
package be.ehb.diabetesstock.controller;

import be.ehb.diabetesstock.entity.ReplacementRequest;
import be.ehb.diabetesstock.services.ReplacementRequestService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/replacement-requests")
public class ReplacementRequestController {

    private final ReplacementRequestService replacementRequestService;

    public ReplacementRequestController(
            ReplacementRequestService replacementRequestService) {
        this.replacementRequestService = replacementRequestService;
    }

    // Alle vervangingsaanvragen van een patiënt ophalen
    @GetMapping("/patient/{patientId}")
    public List<ReplacementRequest> getRequestsByPatientId(
            @PathVariable Integer patientId) {

        return replacementRequestService.findByPatientId(patientId);
    }

    // Alle vervangingsaanvragen van een zorgverlener ophalen
    @GetMapping("/caregiver/{caregiverId}")
    public List<ReplacementRequest> getRequestsByCaregiverId(
            @PathVariable Integer caregiverId) {

        return replacementRequestService.findByBehandelaarId(caregiverId);
    }
}
