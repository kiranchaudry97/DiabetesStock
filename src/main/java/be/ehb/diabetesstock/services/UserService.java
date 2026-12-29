
package be.ehb.diabetesstock.services;

import be.ehb.diabetesstock.entity.User;
import be.ehb.diabetesstock.repository.UserRepository;
import be.ehb.diabetesstock.repository.PatientInvitationRepository;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final PatientInvitationRepository patientInvitationRepository;

    public UserService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            PatientInvitationRepository patientInvitationRepository) {

        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.patientInvitationRepository = patientInvitationRepository;
    }


    // ==========================================
    // ALLE GEBRUIKERS OPHALEN
    // ==========================================

    public List<User> findAll() {
        return userRepository.findAll();
    }


    // ==========================================
    // GEBRUIKER OPHALEN VIA ID
    // ==========================================

    public Optional<User> findById(Integer id) {
        return userRepository.findById(id);
    }


    // ==========================================
    // GEBRUIKER OPHALEN VIA E-MAIL
    // ==========================================

    public Optional<User> findByEmail(String email) {
        return userRepository.findByEmail(email);
    }


    // ==========================================
    // CONTROLEREN OF E-MAIL BESTAAT
    // ==========================================

    public boolean existsByEmail(String email) {
        return userRepository.existsByEmail(email);
    }


    // ==========================================
    // GEBRUIKER OPSLAAN
    // ==========================================

    public User save(User user) {
        return userRepository.save(user);
    }


    // ==========================================
    // ACCOUNTGEGEVENS WIJZIGEN
    // ==========================================

    @Transactional
    public User wijzigAccountgegevens(
            Integer userId,
            String voornaam,
            String achternaam,
            String email,
            String rijksregisternummer) {

        if (voornaam == null || voornaam.isBlank()) {
            throw new IllegalArgumentException(
                    "Voornaam is verplicht."
            );
        }

        if (achternaam == null || achternaam.isBlank()) {
            throw new IllegalArgumentException(
                    "Achternaam is verplicht."
            );
        }

        if (email == null || email.isBlank()) {
            throw new IllegalArgumentException(
                    "E-mailadres is verplicht."
            );
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Gebruiker niet gevonden."
                ));

        String genormaliseerdEmail =
                email.trim().toLowerCase(Locale.ROOT);

        Optional<User> bestaandeGebruiker =
                userRepository.findByEmail(genormaliseerdEmail);

        if (bestaandeGebruiker.isPresent()
                && !bestaandeGebruiker.get().getId().equals(userId)) {

            throw new IllegalArgumentException(
                    "Dit e-mailadres is al in gebruik."
            );
        }

        user.setNaam(
                voornaam.trim() + " " + achternaam.trim()
        );

        user.setEmail(genormaliseerdEmail);

        user.setRijksregisternummer(
                rijksregisternummer == null
                        ? null
                        : rijksregisternummer.trim()
        );

        return userRepository.save(user);
    }


    // ==========================================
    // PATIËNTACCOUNT AANMAKEN
    // ==========================================

    @Transactional
    public User maakPatientAccountAan(
            String naam,
            String email,
            String rijksregisternummer) {

        if (naam == null || naam.isBlank()) {
            throw new IllegalArgumentException(
                    "Naam is verplicht."
            );
        }

        if (email == null || email.isBlank()) {
            throw new IllegalArgumentException(
                    "E-mailadres is verplicht."
            );
        }

        String genormaliseerdEmail =
                email.trim().toLowerCase(Locale.ROOT);

        if (userRepository.existsByEmail(genormaliseerdEmail)) {
            throw new IllegalArgumentException(
                    "Dit e-mailadres is al in gebruik."
            );
        }

        User patient = new User();

        patient.setNaam(naam.trim());
        patient.setEmail(genormaliseerdEmail);

        patient.setRijksregisternummer(
                rijksregisternummer == null
                        ? null
                        : rijksregisternummer.trim()
        );

        patient.setRol("PATIENT");

        // Account blijft inactief tot wachtwoord ingesteld is.
        patient.setActief(false);

        // Willekeurig tijdelijk wachtwoord genereren.
        byte[] randomBytes = new byte[32];

        new SecureRandom().nextBytes(randomBytes);

        String tijdelijkWachtwoord =
                Base64.getUrlEncoder()
                        .withoutPadding()
                        .encodeToString(randomBytes);

        // Tijdelijk wachtwoord hashen met BCrypt.
        String wachtwoordHash =
                passwordEncoder.encode(tijdelijkWachtwoord);

        patient.setWachtwoordHash(wachtwoordHash);

        return userRepository.save(patient);
    }


    // ==========================================
    // WACHTWOORD WIJZIGEN
    // ==========================================

    public User wijzigWachtwoord(
            Integer userId,
            String nieuwWachtwoord) {

        if (nieuwWachtwoord == null
                || nieuwWachtwoord.length() < 8) {

            throw new IllegalArgumentException(
                    "Het wachtwoord moet minstens 8 tekens bevatten."
            );
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Gebruiker niet gevonden."
                ));

        String wachtwoordHash =
                passwordEncoder.encode(nieuwWachtwoord);

        user.setWachtwoordHash(wachtwoordHash);

        return userRepository.save(user);
    }


    // ==========================================
    // WACHTWOORD WIJZIGEN MET CONTROLE
    // ==========================================

    @Transactional
    public User wijzigWachtwoordMetControle(
            Integer userId,
            String huidigWachtwoord,
            String nieuwWachtwoord,
            String bevestigWachtwoord) {

        if (huidigWachtwoord == null
                || huidigWachtwoord.isBlank()) {

            throw new IllegalArgumentException(
                    "Vul je huidige wachtwoord in."
            );
        }

        if (nieuwWachtwoord == null
                || nieuwWachtwoord.length() < 8) {

            throw new IllegalArgumentException(
                    "Het nieuwe wachtwoord moet minstens 8 tekens bevatten."
            );
        }

        if (!nieuwWachtwoord.equals(bevestigWachtwoord)) {
            throw new IllegalArgumentException(
                    "De nieuwe wachtwoorden komen niet overeen."
            );
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Gebruiker niet gevonden."
                ));

        if (!passwordEncoder.matches(
                huidigWachtwoord,
                user.getWachtwoordHash())) {

            throw new IllegalArgumentException(
                    "Het huidige wachtwoord is onjuist."
            );
        }

        user.setWachtwoordHash(
                passwordEncoder.encode(nieuwWachtwoord)
        );

        return userRepository.save(user);
    }


    // ==========================================
    // WACHTWOORD CONTROLEREN
    // ==========================================

    public boolean controleerWachtwoord(
            String email,
            String wachtwoord) {

        if (email == null || email.isBlank()
                || wachtwoord == null) {

            return false;
        }

        User user = userRepository.findByEmail(
                email.trim().toLowerCase(Locale.ROOT)
        ).orElseThrow(() -> new IllegalArgumentException(
                "Gebruiker niet gevonden."
        ));

        return passwordEncoder.matches(
                wachtwoord,
                user.getWachtwoordHash()
        );
    }


    // ==========================================
    // PATIËNT VERWIJDEREN
    // ==========================================

    @Transactional
    public void deleteById(Integer id) {

        User patient = userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Patiënt niet gevonden."
                ));

        // Extra controle: alleen patiëntaccounts verwijderen.
        if (!"PATIENT".equals(patient.getRol())) {
            throw new IllegalArgumentException(
                    "Deze gebruiker is geen patiënt."
            );
        }

        // Eerst gekoppelde uitnodigingen verwijderen.
        patientInvitationRepository.deleteByUser_Id(id);

        // Daarna het patiëntaccount verwijderen.
        userRepository.delete(patient);
    }

}
