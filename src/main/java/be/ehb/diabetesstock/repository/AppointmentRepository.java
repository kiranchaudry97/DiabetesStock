package be.ehb.diabetesstock.repository;

import be.ehb.diabetesstock.entity.Appointment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface AppointmentRepository extends JpaRepository<Appointment, Integer> {

    List<Appointment> findByUserId(Integer userId);

    List<Appointment> findByUserIdAndStatus(Integer userId, String status);

    List<Appointment> findByDatum(LocalDate datum);

    List<Appointment> findByUserIdAndDatumAfter(Integer userId, LocalDate datum);
}