
package be.ehb.diabetesstock.controller;

import be.ehb.diabetesstock.dto.PatientCaregiverResponse;
import be.ehb.diabetesstock.dto.PatientMaterialNeedResponse;
import be.ehb.diabetesstock.dto.MaterialNeedResponse;
import be.ehb.diabetesstock.entity.Appointment;
import be.ehb.diabetesstock.entity.PatientCaregiver;
import be.ehb.diabetesstock.entity.User;
import be.ehb.diabetesstock.repository.UserRepository;
import be.ehb.diabetesstock.services.AppointmentService;
import be.ehb.diabetesstock.services.PatientCaregiverService;
import be.ehb.diabetesstock.services.StockService;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/patient-caregivers")
public class PatientCaregiverController {

    private final PatientCaregiverService patientCaregiverService;
    private final StockService stockService;
    private final AppointmentService appointmentService;
    private final UserRepository userRepository;

    public PatientCaregiverController(
            PatientCaregiverService patientCaregiverService,
            StockService stockService,
            AppointmentService appointmentService,
            UserRepository userRepository) {

        this.patientCaregiverService = patientCaregiverService;
        this.stockService = stockService;
        this.appointmentService = appointmentService;
        this.userRepository = userRepository;
    }

    // ==========================================
    // INGelogde GEBRUIKER OPHALEN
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

    private boolean isZorgverlener(User user) {
        return "CAREGIVER".equals(user.getRol());
    }

    // ==========================================
    // GEBRUIKER OPHALEN
    // ==========================================

    private User haalGebruikerOp(Integer userId) {

        return userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Gebruiker niet gevonden."
                ));
    }

    // ==========================================
    // TOEGANG TOT PATIËNT CONTROLEREN
    // ==========================================

    private void controleerToegangTotPatient(
            User ingelogdeGebruiker,
            User patient) {

        if (!"PATIENT".equals(patient.getRol())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "De opgegeven gebruiker is geen patiënt."
            );
        }

        // Zorgverleners mogen alle patiënten bekijken.
        if (isZorgverlener(ingelogdeGebruiker)) {
            return;
        }

        // Patiënten mogen alleen hun eigen gegevens bekijken.
        if ("PATIENT".equals(ingelogdeGebruiker.getRol())
                && ingelogdeGebruiker.getId().equals(patient.getId())) {
            return;
        }

        throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Je hebt geen toegang tot deze patiënt."
        );
    }

    // ==========================================
    // ZORGVERLENERS VAN EEN PATIËNT OPHALEN
    // ==========================================

    @GetMapping("/patient/{patientId}")
    @Transactional(readOnly = true)
    public List<PatientCaregiverResponse> getCaregiversByPatientId(
            @PathVariable Integer patientId,
            Authentication authentication) {

        User ingelogdeGebruiker =
                getIngelogdeGebruiker(authentication);

        User patient = haalGebruikerOp(patientId);

        controleerToegangTotPatient(ingelogdeGebruiker, patient);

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

    // ==========================================
    // PATIËNTEN VAN EEN ZORGVERLENER OPHALEN
    // ==========================================

    @GetMapping("/caregiver/{caregiverId}")
    @Transactional(readOnly = true)
    public List<PatientCaregiverResponse> getPatientsByCaregiverId(
            @PathVariable Integer caregiverId,
            Authentication authentication) {

        User ingelogdeGebruiker =
                getIngelogdeGebruiker(authentication);

        if (!isZorgverlener(ingelogdeGebruiker)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Alleen zorgverleners hebben toegang."
            );
        }

        if (!ingelogdeGebruiker.getId().equals(caregiverId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Je kunt alleen je eigen gekoppelde patiënten opvragen."
            );
        }

        User caregiver = haalGebruikerOp(caregiverId);

        if (!isZorgverlener(caregiver)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "De opgegeven gebruiker is geen zorgverlener."
            );
        }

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

    // ==========================================
    // MATERIAALBEHOEFTE VAN GEKOPPELDE PATIËNTEN
    // ==========================================

    @GetMapping("/caregiver/{caregiverId}/patient-needs")
    @Transactional(readOnly = true)
    public List<PatientMaterialNeedResponse> getPatientMaterialNeeds(
            @PathVariable Integer caregiverId,
            Authentication authentication) {

        User ingelogdeGebruiker =
                getIngelogdeGebruiker(authentication);

        if (!isZorgverlener(ingelogdeGebruiker)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Alleen zorgverleners hebben toegang."
            );
        }

        if (!ingelogdeGebruiker.getId().equals(caregiverId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Je kunt deze gegevens niet opvragen."
            );
        }

        // Alleen gekoppelde patiënten ophalen.
        List<PatientCaregiver> relationships =
                patientCaregiverService.findByCaregiverId(caregiverId);

        return relationships.stream()
                .map(relationship -> {

                    User patient = relationship.getPatient();

                    // Eerstvolgende geplande materiaalafhaling ophalen.
                    Optional<Appointment> volgendeAfspraak =
                            appointmentService.findNextAppointment(
                                    patient.getId()
                            );

                    // Materiaalbehoefte berekenen.
                    List<MaterialNeedResponse> materiaalbehoefte;

                    if (volgendeAfspraak.isPresent()) {

                        materiaalbehoefte =
                                stockService.berekenMateriaalbehoefte(
                                        patient.getId(),
                                        volgendeAfspraak.get().getDatum()
                                );

                    } else {

                        materiaalbehoefte = List.of();
                    }

                    return new PatientMaterialNeedResponse(
                            patient.getId(),
                            patient.getNaam(),
                            materiaalbehoefte
                    );
                })
                .toList();
    }
}
