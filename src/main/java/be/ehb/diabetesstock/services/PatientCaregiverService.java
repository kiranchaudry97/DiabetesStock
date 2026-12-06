package be.ehb.diabetesstock.services;

import be.ehb.diabetesstock.entity.PatientCaregiver;
import be.ehb.diabetesstock.repository.PatientCaregiverRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class PatientCaregiverService {

    private final PatientCaregiverRepository patientCaregiverRepository;

    public PatientCaregiverService(PatientCaregiverRepository patientCaregiverRepository) {
        this.patientCaregiverRepository = patientCaregiverRepository;
    }

    public List<PatientCaregiver> findAll() {
        return patientCaregiverRepository.findAll();
    }

    public List<PatientCaregiver> findByPatientId(Integer patientId) {
        return patientCaregiverRepository.findByPatientId(patientId);
    }

    public List<PatientCaregiver> findByCaregiverId(Integer caregiverId) {
        return patientCaregiverRepository.findByCaregiverId(caregiverId);
    }

    public boolean existsByPatientIdAndCaregiverId(Integer patientId, Integer caregiverId) {
        return patientCaregiverRepository
                .existsByPatientIdAndCaregiverId(patientId, caregiverId);
    }

    public PatientCaregiver save(PatientCaregiver patientCaregiver) {
        return patientCaregiverRepository.save(patientCaregiver);
    }

    public void deleteById(Integer id) {
        patientCaregiverRepository.deleteById(id);
    }
}