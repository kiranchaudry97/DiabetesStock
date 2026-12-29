
package be.ehb.diabetesstock.controller;

import be.ehb.diabetesstock.dto.DefectReportRequest;
import be.ehb.diabetesstock.dto.DefectReportResponse;
import be.ehb.diabetesstock.dto.DefectReportStatusRequest;
import be.ehb.diabetesstock.dto.DefectPickupOptionsRequest;
import be.ehb.diabetesstock.dto.ChooseDefectPickupDateRequest;

import be.ehb.diabetesstock.entity.DefectReport;
import be.ehb.diabetesstock.entity.Material;
import be.ehb.diabetesstock.entity.User;

import be.ehb.diabetesstock.repository.UserRepository;

import be.ehb.diabetesstock.services.DefectReportService;
import be.ehb.diabetesstock.services.MaterialService;
import be.ehb.diabetesstock.services.DefectPickupService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;

import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/defect-reports")
public class DefectReportController {

    private final DefectReportService defectReportService;
    private final MaterialService materialService;
    private final UserRepository userRepository;
    private final DefectPickupService defectPickupService;

    public DefectReportController(
            DefectReportService defectReportService,
            MaterialService materialService,
            UserRepository userRepository,
            DefectPickupService defectPickupService) {

        this.defectReportService = defectReportService;
        this.materialService = materialService;
        this.userRepository = userRepository;
        this.defectPickupService = defectPickupService;
    }

    // ==========================================
    // INGELOGDE GEBRUIKER OPHALEN
    // ==========================================

    private User getIngelogdeGebruiker(
            Authentication authentication) {

        if (authentication == null) {
            throw new AccessDeniedException(
                    "Je moet ingelogd zijn."
            );
        }

        return userRepository.findByEmail(authentication.getName())
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.UNAUTHORIZED,
                                "Gebruiker niet gevonden."
                        ));
    }

    // ==========================================
    // CONTROLEREN OF GEBRUIKER ZORGVERLENER IS
    // ==========================================

    private boolean isZorgverlener(
            Authentication authentication) {

        User gebruiker = getIngelogdeGebruiker(authentication);

        return "CAREGIVER".equalsIgnoreCase(
                gebruiker.getRol()
        );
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

        if (!"PATIENT".equalsIgnoreCase(patient.getRol())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "De opgegeven gebruiker is geen patiënt."
            );
        }

        return patient;
    }

    // ==========================================
    // TOEGANG TOT PATIËNTGEGEVENS CONTROLEREN
    // ==========================================

    private User controleerToegang(
            Integer patientId,
            Authentication authentication) {

        User huidigeGebruiker =
                getIngelogdeGebruiker(authentication);

        // Patiënt mag alleen eigen gegevens bekijken
        if ("PATIENT".equalsIgnoreCase(huidigeGebruiker.getRol())
                && huidigeGebruiker.getId().equals(patientId)) {

            return huidigeGebruiker;
        }

        // Zorgverlener mag patiënten bekijken
        if ("CAREGIVER".equalsIgnoreCase(huidigeGebruiker.getRol())) {
            return haalPatientOp(patientId);
        }

        throw new AccessDeniedException(
                "Je hebt geen toegang tot deze defectmelding."
        );
    }

    // ==========================================
    // ALLE DEFECTMELDINGEN OPHALEN
    // Alleen voor zorgverleners
    // ==========================================

    @GetMapping
    public List<DefectReportResponse> getAllDefectReports(
            Authentication authentication) {

        if (!isZorgverlener(authentication)) {
            throw new AccessDeniedException(
                    "Alleen zorgverleners mogen alle defectmeldingen bekijken."
            );
        }

        return defectReportService.findAll()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // ==========================================
    // DEFECTMELDINGEN VAN EEN PATIËNT OPHALEN
    // ==========================================

    @GetMapping("/patient/{patientId}")
    public List<DefectReportResponse> getDefectReportsByPatientId(
            @PathVariable Integer patientId,
            Authentication authentication) {

        controleerToegang(patientId, authentication);

        return defectReportService.findByPatientId(patientId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // ==========================================
    // NIEUWE DEFECTMELDING REGISTREREN
    // Alleen patiënt voor zichzelf
    // ==========================================

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public DefectReportResponse registreerDefectmelding(
            @Valid @RequestBody DefectReportRequest request,
            Authentication authentication) {

        User huidigeGebruiker =
                getIngelogdeGebruiker(authentication);

        if (!"PATIENT".equalsIgnoreCase(huidigeGebruiker.getRol())
                || !huidigeGebruiker.getId()
                .equals(request.patientId())) {

            throw new AccessDeniedException(
                    "Je mag alleen een defectmelding voor jezelf registreren."
            );
        }

        User patient = huidigeGebruiker;

        // Materiaal ophalen
        Material material = materialService.findById(
                request.materialId()
        ).orElseThrow(() ->
                new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Materiaal niet gevonden."
                ));

        // Alleen sensoren toelaten
        if (!"Sensoren".equalsIgnoreCase(material.getNaam())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Een defectmelding kan alleen voor sensoren worden geregistreerd."
            );
        }

        // Defectmelding aanmaken
        DefectReport report = new DefectReport();

        report.setPatient(patient);
        report.setMaterial(material);
        report.setSerienummer(request.serienummer());
        report.setInstallatiedatum(request.installatiedatum());
        report.setDefectdatum(request.defectdatum());
        report.setReden(request.reden());
        report.setOpmerking(request.opmerking());

        DefectReport saved =
                defectReportService.registreerDefectmelding(report);

        return toResponse(saved);
    }

    // ==========================================
    // STATUS VAN DEFECTMELDING WIJZIGEN
    // Alleen voor zorgverleners
    // ==========================================

    @PutMapping("/{id}/status")
    public DefectReportResponse wijzigStatus(
            @PathVariable Integer id,
            @Valid @RequestBody DefectReportStatusRequest request,
            Authentication authentication) {

        DefectReport report = defectReportService.findById(id)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Defectmelding niet gevonden."
                        ));

        controleerToegang(
                report.getPatient().getId(),
                authentication
        );

        if (!isZorgverlener(authentication)) {
            throw new AccessDeniedException(
                    "Alleen een zorgverlener mag de status wijzigen."
            );
        }

        DefectReport updatedReport =
                defectReportService.wijzigStatus(
                        id,
                        request.status()
                );

        return toResponse(updatedReport);
    }

    // ==========================================
    // OPHAALDATA AANBIEDEN
    // Alleen zorgverlener
    // ==========================================

    @PostMapping("/{id}/pickup-options")
    public DefectReportResponse biedOphaaldataAan(
            @PathVariable Integer id,
            @Valid @RequestBody DefectPickupOptionsRequest request,
            Authentication authentication) {

        if (!isZorgverlener(authentication)) {
            throw new AccessDeniedException(
                    "Alleen zorgverleners mogen ophaaldata aanbieden."
            );
        }

        defectReportService.findById(id)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Defectmelding niet gevonden."
                        ));

        defectPickupService.biedOphaaldataAan(
                id,
                request.beschikbareOphaaldata()
        );

        DefectReport updated = defectReportService.findById(id)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Defectmelding niet gevonden."
                        ));

        return toResponse(updated);
    }

    // ==========================================
    // BESCHIKBARE OPHAALDATA OPHALEN
    // Patiënt of zorgverlener
    // ==========================================

    @GetMapping("/{id}/pickup-options")
    public List<LocalDate> getOphaaldata(
            @PathVariable Integer id,
            Authentication authentication) {

        DefectReport report = defectReportService.findById(id)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Defectmelding niet gevonden."
                        ));

        controleerToegang(
                report.getPatient().getId(),
                authentication
        );

        return defectPickupService.haalOphaaldataOp(id);
    }

    // ==========================================
    // PATIËNT KIEST OPHAALDATUM
    // ==========================================

    @PutMapping("/{id}/choose-pickup")
    public DefectReportResponse kiesOphaaldatum(
            @PathVariable Integer id,
            @Valid @RequestBody ChooseDefectPickupDateRequest request,
            Authentication authentication) {

        User gebruiker = getIngelogdeGebruiker(authentication);

        DefectReport report = defectReportService.findById(id)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Defectmelding niet gevonden."
                        ));

        if (!"PATIENT".equalsIgnoreCase(gebruiker.getRol())
                || !gebruiker.getId()
                .equals(report.getPatient().getId())) {

            throw new AccessDeniedException(
                    "Alleen de betrokken patiënt mag een ophaaldatum kiezen."
            );
        }

        DefectReport updated =
                defectPickupService.kiesOphaaldatum(
                        id,
                        request.ophaaldatum()
                );

        return toResponse(updated);
    }

    // ==========================================
    // OPHALING REGISTREREN
    // Alleen zorgverlener
    // ==========================================

    @PutMapping("/{id}/mark-picked-up")
    public DefectReportResponse registreerOphaling(
            @PathVariable Integer id,
            Authentication authentication) {

        User zorgverlener = getIngelogdeGebruiker(authentication);

        if (!"CAREGIVER".equalsIgnoreCase(zorgverlener.getRol())) {
            throw new AccessDeniedException(
                    "Alleen zorgverleners mogen een ophaling registreren."
            );
        }

        DefectReport updated =
                defectPickupService.registreerOphaling(
                        id,
                        zorgverlener.getId()
                );

        return toResponse(updated);
    }

    // ==========================================
    // DEFECTMELDING AFRONDEN
    // Alleen zorgverlener
    // ==========================================

    @PutMapping("/{id}/complete")
    public DefectReportResponse rondMeldingAf(
            @PathVariable Integer id,
            Authentication authentication) {

        if (!isZorgverlener(authentication)) {
            throw new AccessDeniedException(
                    "Alleen zorgverleners mogen een melding afronden."
            );
        }

        DefectReport updated =
                defectPickupService.rondMeldingAf(id);

        return toResponse(updated);
    }

    // ==========================================
    // DEFECTMELDING OMZETTEN NAAR RESPONSE DTO
    // ==========================================

    private DefectReportResponse toResponse(
            DefectReport report) {

        List<LocalDate> beschikbareOphaaldata =
                defectPickupService.haalOphaaldataOp(
                        report.getId()
                );

        return new DefectReportResponse(
                report.getId(),
                report.getPatient().getId(),
                report.getPatient().getNaam(),
                report.getMaterial().getId(),
                report.getMaterial().getNaam(),
                report.getSerienummer(),
                report.getInstallatiedatum(),
                report.getDefectdatum(),
                report.getReden(),
                report.getStatus(),
                report.getOpmerking(),
                report.getRegistratiedatum(),
                report.getGekozenOphaaldatum(),
                report.getOpgehaaldOp(),
                beschikbareOphaaldata,
                defectPickupService.getOphaalperiode()
        );
    }
}
