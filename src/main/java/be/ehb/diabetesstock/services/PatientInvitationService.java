
package be.ehb.diabetesstock.services;

import be.ehb.diabetesstock.dto.PatientInvitationInfoResponse;
import be.ehb.diabetesstock.entity.PatientInvitation;
import be.ehb.diabetesstock.entity.User;
import be.ehb.diabetesstock.repository.PatientInvitationRepository;
import be.ehb.diabetesstock.repository.UserRepository;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;

@Service
public class PatientInvitationService {

    private final PatientInvitationRepository invitationRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    private final SecureRandom secureRandom = new SecureRandom();

    public PatientInvitationService(
            PatientInvitationRepository invitationRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder) {

        this.invitationRepository = invitationRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    // ==========================================
    // UITNODIGING AANMAKEN
    // ==========================================

    @Transactional
    public String maakUitnodiging(User patient) {

        if (patient == null) {
            throw new IllegalArgumentException(
                    "Er werd geen patiënt opgegeven."
            );
        }

        if (!"PATIENT".equalsIgnoreCase(patient.getRol())) {
            throw new IllegalArgumentException(
                    "Een uitnodiging kan alleen voor een patiëntaccount worden aangemaakt."
            );
        }

        // Genereer een veilige, willekeurige token.
        byte[] randomBytes = new byte[32];
        secureRandom.nextBytes(randomBytes);

        String token = Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(randomBytes);

        // Sla enkel de hash van de token op.
        PatientInvitation invitation = new PatientInvitation();

        invitation.setUser(patient);
        invitation.setTokenHash(hashToken(token));

        LocalDateTime nu = LocalDateTime.now();

        // Uitnodiging is 48 uur geldig.
        invitation.setExpiresAt(nu.plusHours(48));
        invitation.setGebruikt(false);
        invitation.setAangemaaktOp(nu);

        invitationRepository.save(invitation);

        // Originele token wordt gebruikt in de activatielink.
        return token;
    }


    // ==========================================
    // UITNODIGING CONTROLEREN
    // EN PATIËNTGEGEVENS OPHALEN
    //
    // GET /api/users/invitation?token=...
    // ==========================================

    @Transactional(readOnly = true)
    public PatientInvitationInfoResponse haalUitnodigingOp(
            String token) {

        // Token controleren.
        if (token == null || token.isBlank()) {
            throw new IllegalArgumentException(
                    "Ongeldige uitnodigingslink."
            );
        }

        // Hash de ontvangen token.
        String tokenHash = hashToken(token);

        // Zoek de uitnodiging op basis van de hash.
        PatientInvitation invitation =
                invitationRepository.findByTokenHash(tokenHash)
                        .orElseThrow(() ->
                                new IllegalArgumentException(
                                        "Deze uitnodiging bestaat niet of is ongeldig."
                                )
                        );

        // Controleer of de uitnodiging al gebruikt is.
        if (invitation.isGebruikt()) {
            throw new IllegalArgumentException(
                    "Deze uitnodiging werd al gebruikt."
            );
        }

        // Controleer de vervaldatum.
        LocalDateTime nu = LocalDateTime.now();

        if (!invitation.getExpiresAt().isAfter(nu)) {
            throw new IllegalArgumentException(
                    "Deze uitnodiging is verlopen. Vraag een nieuwe uitnodiging aan."
            );
        }

        User patient = invitation.getUser();

        // Controleer of de uitnodiging bij een patiënt hoort.
        if (patient == null ||
                !"PATIENT".equalsIgnoreCase(patient.getRol())) {

            throw new IllegalArgumentException(
                    "Deze uitnodiging is ongeldig."
            );
        }

        // Controleer of het account nog niet geactiveerd is.
        if (patient.isActief()) {
            throw new IllegalArgumentException(
                    "Dit account is al geactiveerd."
            );
        }

        // Geef alleen noodzakelijke patiëntgegevens terug.
        return new PatientInvitationInfoResponse(
                patient.getNaam(),
                patient.getEmail(),
                invitation.getExpiresAt()
        );
    }


    // ==========================================
    // ACCOUNT ACTIVEREN
    //
    // POST /api/users/activate-account
    // ==========================================

    @Transactional
    public void activeerAccount(
            String token,
            String wachtwoord) {

        if (token == null || token.isBlank()) {
            throw new IllegalArgumentException(
                    "Ongeldige uitnodigingslink."
            );
        }

        // Wachtwoord controleren.
        if (wachtwoord == null || wachtwoord.length() < 8) {
            throw new IllegalArgumentException(
                    "Het wachtwoord moet minstens 8 tekens bevatten."
            );
        }

        boolean heeftHoofdletter =
                wachtwoord.matches(".*[A-Z].*");

        boolean heeftCijfer =
                wachtwoord.matches(".*[0-9].*");

        boolean heeftSpeciaalTeken =
                wachtwoord.matches(".*[^A-Za-z0-9].*");

        if (!heeftHoofdletter ||
                !heeftCijfer ||
                !heeftSpeciaalTeken) {

            throw new IllegalArgumentException(
                    "Het wachtwoord moet minstens één hoofdletter, " +
                            "één cijfer en één speciaal teken bevatten."
            );
        }

        // Hash de ontvangen token.
        String tokenHash = hashToken(token);

        // Zoek de uitnodiging op.
        PatientInvitation invitation =
                invitationRepository.findByTokenHash(tokenHash)
                        .orElseThrow(() ->
                                new IllegalArgumentException(
                                        "Deze uitnodiging bestaat niet of is ongeldig."
                                )
                        );

        // Controleer of de uitnodiging al gebruikt is.
        if (invitation.isGebruikt()) {
            throw new IllegalArgumentException(
                    "Deze uitnodiging werd al gebruikt."
            );
        }

        // Controleer de vervaldatum.
        LocalDateTime nu = LocalDateTime.now();

        if (!invitation.getExpiresAt().isAfter(nu)) {
            throw new IllegalArgumentException(
                    "Deze uitnodiging is verlopen. Vraag een nieuwe uitnodiging aan."
            );
        }

        User patient = invitation.getUser();

        if (patient == null ||
                !"PATIENT".equalsIgnoreCase(patient.getRol())) {

            throw new IllegalArgumentException(
                    "Deze uitnodiging is ongeldig."
            );
        }

        if (patient.isActief()) {
            throw new IllegalArgumentException(
                    "Dit account is al geactiveerd."
            );
        }

        // Stel het wachtwoord veilig in met BCrypt.
        patient.setWachtwoordHash(
                passwordEncoder.encode(wachtwoord)
        );

        // Activeer het account.
        patient.setActief(true);

        userRepository.save(patient);

        // Markeer de uitnodiging als gebruikt.
        invitation.setGebruikt(true);

        invitationRepository.save(invitation);
    }


    // ==========================================
    // TOKEN HASHEN MET SHA-256
    // ==========================================

    private String hashToken(String token) {

        try {

            MessageDigest digest =
                    MessageDigest.getInstance("SHA-256");

            byte[] hash = digest.digest(
                    token.getBytes(StandardCharsets.UTF_8)
            );

            return HexFormat.of().formatHex(hash);

        } catch (NoSuchAlgorithmException e) {

            throw new IllegalStateException(
                    "SHA-256 is niet beschikbaar.",
                    e
            );
        }
    }
}
