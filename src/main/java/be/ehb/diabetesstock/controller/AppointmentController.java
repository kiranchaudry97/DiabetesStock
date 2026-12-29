
package be.ehb.diabetesstock.controller;

import be.ehb.diabetesstock.dto.AppointmentRequest;
import be.ehb.diabetesstock.dto.AppointmentResponse;
import be.ehb.diabetesstock.entity.Appointment;
import be.ehb.diabetesstock.entity.User;
import be.ehb.diabetesstock.repository.UserRepository;
import be.ehb.diabetesstock.services.AppointmentService;
import be.ehb.diabetesstock.services.NotificationService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/appointments")
public class AppointmentController {

    private final AppointmentService appointmentService;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    private static final String MATERIAALOPHALING = "MATERIAALOPHALING";
    private static final String DEFECT_SENSOR_OPHALING = "DEFECT_SENSOR_OPHALING";

    private static final Set<String> TOEGESTANE_STATUSSEN =
            Set.of("GEPLAND", "GEANNULEERD");

    public AppointmentController(
            AppointmentService appointmentService,
            UserRepository userRepository,
            NotificationService notificationService) {

        this.appointmentService = appointmentService;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
    }

    // ==========================================
    // INGELOGDE GEBRUIKER OPHALEN
    // ==========================================

    private User getIngelogdeGebruiker(Authentication authentication) {

        if (authentication == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Je moet ingelogd zijn."
            );
        }

        return userRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Gebruiker niet gevonden."
                ));
    }

    // ==========================================
    // CONTROLEREN OF GEBRUIKER ZORGVERLENER IS
    // ==========================================

    private boolean isZorgverlener(User gebruiker) {
        return "CAREGIVER".equals(gebruiker.getRol());
    }

    // ==========================================
    // PATIËNT OPHALEN EN CONTROLEREN
    // ==========================================

    private User haalPatientOp(Integer userId) {

        User patient = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Patiënt niet gevonden."
                ));

        if (!"PATIENT".equals(patient.getRol())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "De opgegeven gebruiker is geen patiënt."
            );
        }

        return patient;
    }

    // ==========================================
    // TOEGANG TOT AFSPRAKEN CONTROLEREN
    // ==========================================

    private void controleerToegang(
            Integer userId,
            Authentication authentication) {

        User huidigeGebruiker = getIngelogdeGebruiker(authentication);

        if ("PATIENT".equals(huidigeGebruiker.getRol())
                && huidigeGebruiker.getId().equals(userId)) {
            return;
        }

        if (isZorgverlener(huidigeGebruiker)) {
            haalPatientOp(userId);
            return;
        }

        throw new AccessDeniedException(
                "Je hebt geen toegang tot deze afspraken."
        );
    }

    // ==========================================
    // AFSPRAAKTYPE CONTROLEREN
    // ==========================================

    private void controleerAfspraakType(String type) {

        if (!MATERIAALOPHALING.equals(type)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Alleen gewone materiaalophalingen kunnen via deze controller beheerd worden."
            );
        }
    }

    // ==========================================
    // AFSPRAAKSTATUS CONTROLEREN
    // ==========================================

    private void controleerStatus(String status) {

        if (status != null
                && !status.isBlank()
                && !TOEGESTANE_STATUSSEN.contains(status)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Gebruik GEPLAND of GEANNULEERD. Overdrachtsstatussen worden automatisch beheerd."
            );
        }
    }

    // ==========================================
    // SPECIALE DEFECTAFSPRAKEN BESCHERMEN
    // ==========================================

    private void controleerGeenDefectOphaling(Appointment appointment) {

        if (DEFECT_SENSOR_OPHALING.equals(appointment.getType())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Deze afspraak wordt beheerd via de vervangingsaanvraag."
            );
        }
    }

    // ==========================================
    // APPOINTMENT OMZETTEN NAAR RESPONSE
    // ==========================================

    private AppointmentResponse toResponse(Appointment appointment) {

        return new AppointmentResponse(
                appointment.getId(),
                appointment.getType(),
                appointment.getDatum(),
                appointment.getStatus(),
                appointment.getOpmerking(),
                appointment.getUser().getId(),
                appointment.getUser().getNaam()
        );
    }

    // ==========================================
    // ALLE AFSPRAKEN VAN EEN PATIËNT OPHALEN
    // ==========================================

    @GetMapping("/user/{userId}")
    @Transactional(readOnly = true)
    public List<AppointmentResponse> getAppointmentsByUserId(
            @PathVariable Integer userId,
            Authentication authentication) {

        controleerToegang(userId, authentication);

        return appointmentService.findByUserId(userId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // ==========================================
    // EERSTVOLGENDE GEPLANDE MATERIAALOPHALING
    // ==========================================

    @GetMapping("/next/{userId}")
    @Transactional(readOnly = true)
    public AppointmentResponse getNextAppointment(
            @PathVariable Integer userId,
            Authentication authentication) {

        controleerToegang(userId, authentication);

        Appointment appointment = appointmentService
                .findNextAppointment(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Geen geplande materiaalophaling gevonden."
                ));

        return toResponse(appointment);
    }

    // ==========================================
    // NIEUWE MATERIAALOPHALING AANMAKEN
    // ==========================================

    @PostMapping("/user/{userId}")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public AppointmentResponse createAppointment(
            @PathVariable Integer userId,
            @Valid @RequestBody AppointmentRequest request,
            Authentication authentication) {

        controleerToegang(userId, authentication);
        controleerAfspraakType(request.type());
        controleerStatus(request.status());

        User patient = haalPatientOp(userId);

        User huidigeGebruiker = getIngelogdeGebruiker(authentication);

        // Patiënten mogen geen afspraakstatus zelf bepalen.
        if (!isZorgverlener(huidigeGebruiker)
                && request.status() != null
                && !request.status().isBlank()) {

            throw new AccessDeniedException(
                    "Alleen een zorgverlener mag de afspraakstatus bepalen."
            );
        }

        Appointment appointment = new Appointment();

        appointment.setUser(patient);
        appointment.setType(request.type());
        appointment.setDatum(request.datum());

        // Iedere nieuwe afspraak begint als GEPLAND.
        appointment.setStatus("GEPLAND");

        appointment.setOpmerking(request.opmerking());

        Appointment saved = appointmentService.save(appointment);

        // Notificatie naar de patiënt.
        notificationService.maakNotificatie(
                patient,
                "Nieuwe materiaalafspraak",
                "Er is een nieuwe materiaalophaling gepland op "
                        + saved.getDatum() + ".",
                "AFSPRAAK"
        );

        return toResponse(saved);
    }

    // ==========================================
    // GEWONE MATERIAALOPHALING WIJZIGEN
    // ==========================================

    @PutMapping("/{appointmentId}")
    @Transactional
    public AppointmentResponse updateAppointment(
            @PathVariable Integer appointmentId,
            @Valid @RequestBody AppointmentRequest request,
            Authentication authentication) {

        Appointment appointment = appointmentService.findById(appointmentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Afspraak niet gevonden."
                ));

        controleerToegang(
                appointment.getUser().getId(),
                authentication
        );

        controleerGeenDefectOphaling(appointment);
        controleerAfspraakType(request.type());
        controleerStatus(request.status());

        User huidigeGebruiker = getIngelogdeGebruiker(authentication);

        User patient = appointment.getUser();

        // Oude gegevens bewaren om wijzigingen te controleren.
        boolean datumGewijzigd =
                !appointment.getDatum().equals(request.datum());

        boolean opmerkingGewijzigd =
                !java.util.Objects.equals(
                        appointment.getOpmerking(),
                        request.opmerking()
                );

        boolean geannuleerd = false;

        // Alleen zorgverleners mogen een afspraak annuleren.
        if (request.status() != null && !request.status().isBlank()) {

            if (!isZorgverlener(huidigeGebruiker)) {
                throw new AccessDeniedException(
                        "Alleen een zorgverlener mag een afspraak annuleren."
                );
            }

            if (!"GEANNULEERD".equals(request.status())) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Alleen annuleren is mogelijk via afspraakbeheer."
                );
            }

            if (!"GEPLAND".equals(appointment.getStatus())) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Deze afspraak kan niet meer geannuleerd worden via afspraakbeheer."
                );
            }

            appointment.setStatus("GEANNULEERD");
            geannuleerd = true;
        }

        // Datum en opmerking mogen door patiënt en zorgverlener gewijzigd worden.
        appointment.setType(request.type());
        appointment.setDatum(request.datum());
        appointment.setOpmerking(request.opmerking());

        Appointment saved = appointmentService.save(appointment);

        // Notificatie bij annulering.
        if (geannuleerd) {

            notificationService.maakNotificatie(
                    patient,
                    "Materiaalafspraak geannuleerd",
                    "Je materiaalafspraak op "
                            + saved.getDatum()
                            + " is geannuleerd.",
                    "AFSPRAAK"
            );

        } else if (datumGewijzigd || opmerkingGewijzigd) {

            // Notificatie bij een relevante wijziging.
            notificationService.maakNotificatie(
                    patient,
                    "Materiaalafspraak gewijzigd",
                    "Je materiaalafspraak is gewijzigd. De nieuwe datum is "
                            + saved.getDatum() + ".",
                    "AFSPRAAK"
            );
        }

        return toResponse(saved);
    }

    // ==========================================
    // GEWONE MATERIAALOPHALING VERWIJDEREN
    // ==========================================

    @DeleteMapping("/{appointmentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteAppointment(
            @PathVariable Integer appointmentId,
            Authentication authentication) {

        Appointment appointment = appointmentService.findById(appointmentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Afspraak niet gevonden."
                ));

        controleerToegang(
                appointment.getUser().getId(),
                authentication
        );

        controleerGeenDefectOphaling(appointment);

        // Verwerkte afspraken mogen niet verwijderd worden.
        if (!"GEPLAND".equals(appointment.getStatus())
                && !"GEANNULEERD".equals(appointment.getStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Een verwerkte afspraak kan niet verwijderd worden."
            );
        }

        User patient = appointment.getUser();
        String datum = appointment.getDatum().toString();

        // Notificatie vóór het verwijderen.
        notificationService.maakNotificatie(
                patient,
                "Materiaalafspraak verwijderd",
                "Je materiaalafspraak op " + datum + " is verwijderd.",
                "AFSPRAAK"
        );

        appointmentService.deleteById(appointmentId);
    }
}
