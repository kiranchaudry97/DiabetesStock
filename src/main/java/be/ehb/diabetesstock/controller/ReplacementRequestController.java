
package be.ehb.diabetesstock.controller;

import be.ehb.diabetesstock.dto.ReplacementRequestRequest;
import be.ehb.diabetesstock.dto.ReplacementRequestResponse;
import be.ehb.diabetesstock.dto.UpdateReplacementRequestStatusRequest;
import be.ehb.diabetesstock.entity.Appointment;
import be.ehb.diabetesstock.entity.DefectReport;
import be.ehb.diabetesstock.entity.ReplacementRequest;
import be.ehb.diabetesstock.entity.User;
import be.ehb.diabetesstock.repository.AppointmentRepository;
import be.ehb.diabetesstock.repository.DefectReportRepository;
import be.ehb.diabetesstock.repository.UserRepository;
import be.ehb.diabetesstock.services.ReplacementRequestService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/replacement-requests")
public class ReplacementRequestController {

    private final ReplacementRequestService replacementRequestService;
    private final UserRepository userRepository;
    private final DefectReportRepository defectReportRepository;
    private final AppointmentRepository appointmentRepository;

    public ReplacementRequestController(
            ReplacementRequestService replacementRequestService,
            UserRepository userRepository,
            DefectReportRepository defectReportRepository,
            AppointmentRepository appointmentRepository) {

        this.replacementRequestService = replacementRequestService;
        this.userRepository = userRepository;
        this.defectReportRepository = defectReportRepository;
        this.appointmentRepository = appointmentRepository;
    }

    // ==========================================
    // VERVANGINGSAANVRAGEN VAN EEN PATIËNT
    // OPHALEN
    // ==========================================

    @Transactional(readOnly = true)
    @GetMapping("/patient/{patientId}")
    public List<ReplacementRequestResponse> getByPatient(
            @PathVariable Integer patientId,
            Authentication authentication) {

        User ingelogdeGebruiker =
                getIngelogdeGebruiker(authentication);

        // Controleren of de opgegeven gebruiker bestaat
        User patient = haalPatientOp(patientId);

        // Patiënt mag alleen eigen aanvragen bekijken
        if (isPatient(ingelogdeGebruiker)
                && !ingelogdeGebruiker.getId().equals(patientId)) {

            throw new AccessDeniedException(
                    "Je mag alleen je eigen vervangingsaanvragen bekijken."
            );
        }

        // Alleen patiënten en zorgverleners toelaten
        if (!isPatient(ingelogdeGebruiker)
                && !isZorgverlener(ingelogdeGebruiker)) {

            throw new AccessDeniedException(
                    "Je hebt geen toegang tot deze functie."
            );
        }

        return replacementRequestService
                .findByPatientId(patient.getId())
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // ==========================================
    // ALLE VERVANGINGSAANVRAGEN OPHALEN
    // ALLEEN ZORGVERLENERS
    // ==========================================

    @Transactional(readOnly = true)
    @GetMapping("/all")
    public List<ReplacementRequestResponse> getAll(
            Authentication authentication) {

        controleerRol(authentication);

        return replacementRequestService.findAll()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // ==========================================
    // VERVANGINGSAANVRAGEN VAN EEN ZORGVERLENER
    // OPHALEN
    // ==========================================

    @Transactional(readOnly = true)
    @GetMapping("/caregiver/{caregiverId}")
    public List<ReplacementRequestResponse> getByCaregiver(
            @PathVariable Integer caregiverId,
            Authentication authentication) {

        controleerRol(authentication);

        User caregiver = userRepository.findById(caregiverId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Zorgverlener niet gevonden."
                        ));

        if (!isZorgverlener(caregiver)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "De opgegeven gebruiker is geen zorgverlener."
            );
        }

        return replacementRequestService
                .findByBehandelaarId(caregiverId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // ==========================================
    // NIEUWE VERVANGINGSAANVRAAG AANMAKEN
    // AUTOMATISCH EEN OPHAALAFSPRAAK AANMAKEN
    // ==========================================

    @PostMapping
    @Transactional
    @ResponseStatus(HttpStatus.CREATED)
    public ReplacementRequestResponse createRequest(
            @Valid @RequestBody ReplacementRequestRequest request,
            Authentication authentication) {

        // Alleen zorgverleners mogen aanvragen aanmaken
        controleerRol(authentication);

        User behandelaar =
                getIngelogdeGebruiker(authentication);

        // Defectmelding ophalen
        DefectReport defectReport =
                defectReportRepository.findById(request.defectReportId())
                        .orElseThrow(() ->
                                new ResponseStatusException(
                                        HttpStatus.NOT_FOUND,
                                        "Defectmelding niet gevonden."
                                ));

        // Alleen defecte sensoren kunnen vervangen worden
        if (!"Sensoren".equalsIgnoreCase(
                defectReport.getMaterial().getNaam())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Vervangingen zijn alleen mogelijk voor defecte sensoren."
            );
        }

        // Controleren of er al een vervangingsaanvraag bestaat
        if (!replacementRequestService
                .findByDefectReportId(defectReport.getId())
                .isEmpty()) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Voor deze defectmelding bestaat al een vervangingsaanvraag."
            );
        }

        // ==========================================
        // APARTE OPHAALAFSPRAAK AANMAKEN
        // ==========================================

        Appointment appointment = new Appointment();

        appointment.setUser(defectReport.getPatient());
        appointment.setType("DEFECT_SENSOR_OPHALING");
        appointment.setDatum(request.ophaaldatum());
        appointment.setStatus("GEPLAND");
        appointment.setOpmerking(
                "Ophaling van één vervangende sensor."
        );

        Appointment opgeslagenAfspraak =
                appointmentRepository.save(appointment);

        // ==========================================
        // VERVANGINGSAANVRAAG AANMAKEN
        // ==========================================

        ReplacementRequest replacementRequest =
                new ReplacementRequest();

        replacementRequest.setDefectReport(defectReport);
        replacementRequest.setAppointment(opgeslagenAfspraak);
        replacementRequest.setBehandelaar(behandelaar);

        // Altijd één vervangende sensor
        replacementRequest.setAantal(1);

        replacementRequest.setStatus("NIEUW");
        replacementRequest.setAanvraagdatum(LocalDate.now());
        replacementRequest.setOpmerking(request.opmerking());

        ReplacementRequest opgeslagenRequest =
                replacementRequestService.save(replacementRequest);

        return toResponse(opgeslagenRequest);
    }

    // ==========================================
    // STATUS VAN VERVANGINGSAANVRAAG WIJZIGEN
    // ==========================================

    @PutMapping("/{requestId}/status")
    public ReplacementRequestResponse updateStatus(
            @PathVariable Integer requestId,
            @Valid @RequestBody UpdateReplacementRequestStatusRequest request,
            Authentication authentication) {

        // Alleen zorgverleners mogen de status wijzigen
        controleerRol(authentication);

        ReplacementRequest updatedRequest =
                replacementRequestService.wijzigStatus(
                        requestId,
                        request.status()
                );

        return toResponse(updatedRequest);
    }

    // ==========================================
    // INGELOGDE GEBRUIKER OPHALEN
    // ==========================================

    private User getIngelogdeGebruiker(
            Authentication authentication) {

        return userRepository.findByEmail(authentication.getName())
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.UNAUTHORIZED,
                                "Ingelogde gebruiker niet gevonden."
                        ));
    }

    // ==========================================
    // PATIËNT OPHALEN EN CONTROLEREN
    // ==========================================

    private User haalPatientOp(Integer patientId) {

        User patient = userRepository.findById(patientId)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Patiënt niet gevonden."
                        ));

        if (!isPatient(patient)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "De opgegeven gebruiker is geen patiënt."
            );
        }

        return patient;
    }

    // ==========================================
    // CONTROLEREN OF GEBRUIKER ZORGVERLENER IS
    // ==========================================

    private boolean isZorgverlener(User user) {
        return "CAREGIVER".equalsIgnoreCase(user.getRol());
    }

    // ==========================================
    // CONTROLEREN OF GEBRUIKER PATIËNT IS
    // ==========================================

    private boolean isPatient(User user) {
        return "PATIENT".equalsIgnoreCase(user.getRol());
    }

    // ==========================================
    // ALLEEN ZORGVERLENERS TOELATEN
    // ==========================================

    private void controleerRol(
            Authentication authentication) {

        User user = getIngelogdeGebruiker(authentication);

        if (!isZorgverlener(user)) {

            throw new AccessDeniedException(
                    "Alleen zorgverleners hebben toegang tot deze functie."
            );
        }
    }

    // ==========================================
    // ENTITY OMZETTEN NAAR RESPONSE DTO
    // ==========================================

    private ReplacementRequestResponse toResponse(
            ReplacementRequest request) {

        DefectReport defectReport = request.getDefectReport();
        Appointment appointment = request.getAppointment();

        return new ReplacementRequestResponse(
                request.getId(),
                defectReport.getId(),
                defectReport.getSerienummer(),
                defectReport.getReden(),
                defectReport.getStatus(),
                appointment != null
                        ? appointment.getId() : null,
                appointment != null
                        ? appointment.getDatum() : null,
                appointment != null
                        ? appointment.getStatus() : null,
                request.getBehandelaar().getId(),
                request.getBehandelaar().getNaam(),
                request.getAantal(),
                request.getStatus(),
                request.getAanvraagdatum(),
                request.getOpmerking()
        );
    }
}
