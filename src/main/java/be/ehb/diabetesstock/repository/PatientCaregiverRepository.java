package be.ehb.diabetesstock.repository;

import be.ehb.diabetesstock.entity.PatientCaregiver;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PatientCaregiverRepository extends JpaRepository<PatientCaregiver, Integer> {

    List<PatientCaregiver> findByPatientId(Integer patientId);

    List<PatientCaregiver> findByCaregiverId(Integer caregiverId);

    boolean existsByPatientIdAndCaregiverId(Integer patientId, Integer caregiverId);
}