
package be.ehb.diabetesstock.controller;

import be.ehb.diabetesstock.dto.PatientCaregiverResponse;
import be.ehb.diabetesstock.entity.PatientCaregiver;
import be.ehb.diabetesstock.services.PatientCaregiverService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/patient-caregivers")
public class PatientCaregiverController {

    private final PatientCaregiverService patientCaregiverService;

    public PatientCaregiverController(
            PatientCaregiverService patientCaregiverService) {
        this.patientCaregiverService = patientCaregiverService;
    }

    @GetMapping("/patient/{patientId}")
    public List<PatientCaregiverResponse> getCaregiversByPatientId(
            @PathVariable Integer patientId) {

        List<PatientCaregiver> relationships =
                patientCaregiverService.findByPatientId(patientId);

        return relationships.stream()
                .map(relationship -> new PatientCaregiverResponse(
                        relationship.getId(),
                        relationship.getPatient().getId(),
                        relationship.getPatient().getNaam(),
                        relationship.getCaregiver().getId(),
                        relationship.getCaregiver().getNaam()
                ))
                .toList();
    }

    @GetMapping("/caregiver/{caregiverId}")
    public List<PatientCaregiverResponse> getPatientsByCaregiverId(
            @PathVariable Integer caregiverId) {

        List<PatientCaregiver> relationships =
                patientCaregiverService.findByCaregiverId(caregiverId);

        return relationships.stream()
                .map(relationship -> new PatientCaregiverResponse(
                        relationship.getId(),
                        relationship.getPatient().getId(),
                        relationship.getPatient().getNaam(),
                        relationship.getCaregiver().getId(),
                        relationship.getCaregiver().getNaam()
                ))
                .toList();
    }
}
