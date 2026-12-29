
package be.ehb.diabetesstock.controller;

import be.ehb.diabetesstock.dto.UserResponse;
import be.ehb.diabetesstock.dto.CreatePatientRequest;
import be.ehb.diabetesstock.dto.UpdateUserRequest;
import be.ehb.diabetesstock.dto.ChangePasswordRequest;
import be.ehb.diabetesstock.dto.PatientInvitationInfoResponse;

import be.ehb.diabetesstock.entity.User;

import be.ehb.diabetesstock.services.UserService;
import be.ehb.diabetesstock.services.PatientInvitationService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;

import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;
    private final PatientInvitationService invitationService;

    public UserController(
            UserService userService,
            PatientInvitationService invitationService) {

        this.userService = userService;
        this.invitationService = invitationService;
    }


    // ==========================================
    // ZORGVERLENER CONTROLEREN
    // ==========================================

    private boolean isZorgverlener(Authentication authentication) {

        return authentication != null
                && authentication.getAuthorities()
                .stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(rol -> rol.equals("ROLE_CAREGIVER"));
    }


    private void controleerZorgverlener(Authentication authentication) {

        if (!isZorgverlener(authentication)) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Alleen zorgverleners mogen patiëntaccounts beheren."
            );
        }
    }


    // ==========================================
    // INGELOGDE GEBRUIKER OPHALEN
    // GET /api/users/me
    // ==========================================

    @GetMapping("/me")
    public UserResponse getCurrentUser(
            Authentication authentication) {

        if (authentication == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Je moet ingelogd zijn."
            );
        }

        String email = authentication.getName();

        User user = userService.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Ingelogde gebruiker niet gevonden."
                ));

        return maakUserResponse(user);
    }


    // ==========================================
    // ACCOUNTGEGEVENS WIJZIGEN
    // PUT /api/users/me
    // ==========================================

    @PutMapping("/me")
    public UserResponse updateCurrentUser(
            @RequestBody UpdateUserRequest request,
            Authentication authentication) {

        if (authentication == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Je moet ingelogd zijn."
            );
        }

        User ingelogdeGebruiker = userService
                .findByEmail(authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Ingelogde gebruiker niet gevonden."
                ));

        try {

            User bijgewerkteGebruiker =
                    userService.wijzigAccountgegevens(
                            ingelogdeGebruiker.getId(),
                            request.voornaam(),
                            request.achternaam(),
                            request.email(),
                            request.rijksregisternummer()
                    );

            return maakUserResponse(bijgewerkteGebruiker);

        } catch (IllegalArgumentException e) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    e.getMessage()
            );
        }
    }


    // ==========================================
    // WACHTWOORD WIJZIGEN
    // PUT /api/users/me/password
    // ==========================================

    @PutMapping("/me/password")
    public Map<String, String> changeCurrentPassword(
            @RequestBody ChangePasswordRequest request,
            Authentication authentication) {

        if (authentication == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Je moet ingelogd zijn."
            );
        }

        User ingelogdeGebruiker = userService
                .findByEmail(authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Ingelogde gebruiker niet gevonden."
                ));

        try {

            userService.wijzigWachtwoordMetControle(
                    ingelogdeGebruiker.getId(),
                    request.huidigWachtwoord(),
                    request.nieuwWachtwoord(),
                    request.bevestigWachtwoord()
            );

            return Map.of(
                    "bericht",
                    "Je wachtwoord is succesvol gewijzigd."
            );

        } catch (IllegalArgumentException e) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    e.getMessage()
            );
        }
    }


    // ==========================================
    // ALLE PATIËNTEN OPHALEN
    // GET /api/users/patients
    // ==========================================

    @GetMapping("/patients")
    public List<UserResponse> getAllPatients(
            Authentication authentication) {

        controleerZorgverlener(authentication);

        return userService.findAll()
                .stream()
                .filter(user ->
                        user.getRol() != null
                                && "PATIENT".equalsIgnoreCase(
                                user.getRol().trim()
                        )
                )
                .map(this::maakUserResponse)
                .toList();
    }


    // ==========================================
    // PATIËNTACCOUNT AANMAKEN
    // POST /api/users/patients
    // ==========================================

    @PostMapping("/patients")
    public Map<String, Object> maakPatientAccountAan(
            @RequestBody CreatePatientRequest request,
            Authentication authentication) {

        controleerZorgverlener(authentication);

        try {

            // 1. Patiëntaccount aanmaken.
            User patient = userService.maakPatientAccountAan(
                    request.naam(),
                    request.email(),
                    request.rijksregisternummer()
            );

            // 2. Uniek uitnodigingstoken genereren.
            String token = invitationService.maakUitnodiging(patient);

            // 3. Activatielink samenstellen.
            String uitnodigingslink =
                    "http://localhost:63342/DiabetesStock/Frontend/pages/activate-account.html?token="
                            + token;

            // 4. Link teruggeven aan de zorgverlener.
            return Map.of(
                    "bericht",
                    "Patiëntaccount succesvol aangemaakt. Kopieer de activatielink om het account te activeren.",

                    "patient",
                    maakUserResponse(patient),

                    "uitnodigingslink",
                    uitnodigingslink,

                    "emailVerzonden",
                    false,

                    "activatieVia",
                    "HANDMATIGE_LINK"
            );

        } catch (IllegalArgumentException e) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    e.getMessage()
            );
        }
    }


    // ==========================================
    // UITNODIGING CONTROLEREN
    // EN PATIËNTGEGEVENS OPHALEN
    //
    // GET /api/users/invitation?token=...
    // ==========================================

    @GetMapping("/invitation")
    public ResponseEntity<PatientInvitationInfoResponse> haalUitnodigingOp(
            @RequestParam String token) {

        try {

            PatientInvitationInfoResponse gegevens =
                    invitationService.haalUitnodigingOp(token);

            return ResponseEntity.ok(gegevens);

        } catch (IllegalArgumentException e) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    e.getMessage()
            );
        }
    }


    // ==========================================
    // ACCOUNT ACTIVEREN VIA UITNODIGING
    //
    // POST /api/users/activate-account
    // ==========================================

    @PostMapping("/activate-account")
    public Map<String, String> activeerAccount(
            @RequestBody Map<String, String> request) {

        try {

            String token = request.get("token");
            String wachtwoord = request.get("wachtwoord");

            invitationService.activeerAccount(
                    token,
                    wachtwoord
            );

            return Map.of(
                    "bericht",
                    "Je account is succesvol geactiveerd."
            );

        } catch (IllegalArgumentException e) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    e.getMessage()
            );
        }
    }


    // ==========================================
    // TIJDELIJKE WACHTWOORDTEST
    // GET /api/users/test-password
    // ==========================================

    @GetMapping("/test-password")
    public Map<String, Boolean> testPassword(
            @RequestParam String wachtwoord,
            Authentication authentication) {

        if (authentication == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Je moet ingelogd zijn."
            );
        }

        boolean correct = userService.controleerWachtwoord(
                authentication.getName(),
                wachtwoord
        );

        return Map.of(
                "wachtwoordCorrect",
                correct
        );
    }


    // ==========================================
    // GEBRUIKER OPHALEN VIA ID
    // GET /api/users/{id}
    // ==========================================

    @GetMapping("/{id:\\d+}")
    public UserResponse getUserById(
            @PathVariable Integer id,
            Authentication authentication) {

        if (authentication == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Je moet ingelogd zijn."
            );
        }

        String email = authentication.getName();

        User ingelogdeGebruiker = userService.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Ingelogde gebruiker niet gevonden."
                ));

        boolean zorgverlener = isZorgverlener(authentication);

        if (!zorgverlener &&
                !ingelogdeGebruiker.getId().equals(id)) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Je hebt geen toegang tot deze gebruikersgegevens."
            );
        }

        User user = userService.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Gebruiker niet gevonden."
                ));

        if (zorgverlener &&
                !"PATIENT".equalsIgnoreCase(user.getRol().trim()) &&
                !user.getId().equals(ingelogdeGebruiker.getId())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Je kunt deze gebruikersgegevens niet bekijken."
            );
        }

        return maakUserResponse(user);
    }


    // ==========================================
    // PATIËNTACCOUNT DEACTIVEREN
    // PUT /api/users/{id}/deactivate
    // ==========================================

    @PutMapping("/{id}/deactivate")
    public UserResponse deactiveerPatient(
            @PathVariable Integer id,
            Authentication authentication) {

        controleerZorgverlener(authentication);

        User patient = haalPatientOp(id);

        patient.setActief(false);

        User opgeslagenPatient = userService.save(patient);

        return maakUserResponse(opgeslagenPatient);
    }


    // ==========================================
    // PATIËNTACCOUNT OPNIEUW ACTIVEREN
    // PUT /api/users/{id}/activate
    // ==========================================

    @PutMapping("/{id}/activate")
    public UserResponse activeerPatient(
            @PathVariable Integer id,
            Authentication authentication) {

        controleerZorgverlener(authentication);

        User patient = haalPatientOp(id);

        patient.setActief(true);

        User opgeslagenPatient = userService.save(patient);

        return maakUserResponse(opgeslagenPatient);
    }


    // ==========================================
    // PATIËNT VERWIJDEREN
    // DELETE /api/users/patients/{id}
    // ==========================================

    @DeleteMapping("/patients/{id}")
    public ResponseEntity<Void> verwijderPatient(
            @PathVariable Integer id,
            Authentication authentication) {

        controleerZorgverlener(authentication);

        haalPatientOp(id);

        userService.deleteById(id);

        return ResponseEntity.noContent().build();
    }


    // ==========================================
    // PATIËNT OPHALEN EN CONTROLEREN
    // ==========================================

    private User haalPatientOp(Integer id) {

        User patient = userService.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Patiënt niet gevonden."
                ));

        if (patient.getRol() == null ||
                !"PATIENT".equalsIgnoreCase(patient.getRol().trim())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Deze gebruiker is geen patiënt."
            );
        }

        return patient;
    }


    // ==========================================
    // USER OMZETTEN NAAR USERRESPONSE
    // ==========================================

    private UserResponse maakUserResponse(User user) {

        return new UserResponse(
                user.getId(),
                user.getNaam(),
                user.getEmail(),
                user.getRol(),
                user.getRijksregisternummer(),
                user.isActief()
        );
    }

}
