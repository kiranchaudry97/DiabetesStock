
package be.ehb.diabetesstock.controller;

import be.ehb.diabetesstock.entity.PatientCaregiver;
import be.ehb.diabetesstock.services.PatientCaregiverService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/patient-caregivers")
public class PatientCaregiverController {

    private final PatientCaregiverService patientCaregiverService;

    public PatientCaregiverController(
            PatientCaregiverService patientCaregiverService) {
        this.patientCaregiverService = patientCaregiverService;
    }

    // Alle zorgverleners van een patiënt ophalen
    @GetMapping("/patient/{patientId}")
    public List<PatientCaregiver> getCaregiversByPatientId(
            @PathVariable Integer patientId) {

        return patientCaregiverService.findByPatientId(patientId);
    }

    // Alle patiënten van een zorgverlener ophalen
    @GetMapping("/caregiver/{caregiverId}")
    public List<PatientCaregiver> getPatientsByCaregiverId(
            @PathVariable Integer caregiverId) {

        return patientCaregiverService.findByCaregiverId(caregiverId);
    }
}
