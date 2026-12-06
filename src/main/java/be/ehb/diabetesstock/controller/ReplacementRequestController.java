
package be.ehb.diabetesstock.controller;

import be.ehb.diabetesstock.dto.ReplacementRequestResponse;
import be.ehb.diabetesstock.entity.ReplacementRequest;
import be.ehb.diabetesstock.services.ReplacementRequestService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/replacement-requests")
public class ReplacementRequestController {

    private final ReplacementRequestService replacementRequestService;

    public ReplacementRequestController(
            ReplacementRequestService replacementRequestService) {
        this.replacementRequestService = replacementRequestService;
    }

    @GetMapping("/patient/{patientId}")
    public List<ReplacementRequestResponse> getRequestsByPatientId(
            @PathVariable Integer patientId) {

        List<ReplacementRequest> requests =
                replacementRequestService.findByPatientId(patientId);

        return requests.stream()
                .map(request -> new ReplacementRequestResponse(
                        request.getId(),
                        request.getDefectReport().getId(),
                        request.getDefectReport().getSerienummer(),
                        request.getDefectReport().getReden(),
                        request.getDefectReport().getStatus(),
                        request.getAppointment() != null
                                ? request.getAppointment().getId() : null,
                        request.getAppointment() != null
                                ? request.getAppointment().getDatum() : null,
                        request.getAppointment() != null
                                ? request.getAppointment().getStatus() : null,
                        request.getBehandelaar().getId(),
                        request.getBehandelaar().getNaam(),
                        request.getAantal(),
                        request.getStatus(),
                        request.getAanvraagdatum(),
                        request.getOpmerking()
                ))
                .toList();
    }

    @GetMapping("/caregiver/{caregiverId}")
    public List<ReplacementRequestResponse> getRequestsByCaregiverId(
            @PathVariable Integer caregiverId) {

        List<ReplacementRequest> requests =
                replacementRequestService.findByBehandelaarId(caregiverId);

        return requests.stream()
                .map(request -> new ReplacementRequestResponse(
                        request.getId(),
                        request.getDefectReport().getId(),
                        request.getDefectReport().getSerienummer(),
                        request.getDefectReport().getReden(),
                        request.getDefectReport().getStatus(),
                        request.getAppointment() != null
                                ? request.getAppointment().getId() : null,
                        request.getAppointment() != null
                                ? request.getAppointment().getDatum() : null,
                        request.getAppointment() != null
                                ? request.getAppointment().getStatus() : null,
                        request.getBehandelaar().getId(),
                        request.getBehandelaar().getNaam(),
                        request.getAantal(),
                        request.getStatus(),
                        request.getAanvraagdatum(),
                        request.getOpmerking()
                ))
                .toList();
    }
}
