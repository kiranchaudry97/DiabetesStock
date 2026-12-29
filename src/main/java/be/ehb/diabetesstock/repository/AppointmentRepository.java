package be.ehb.diabetesstock.repository;

import be.ehb.diabetesstock.entity.Appointment;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface AppointmentRepository extends JpaRepository<Appointment, Integer> {

    List<Appointment> findByUserId(Integer userId);

    List<Appointment> findByUserIdAndStatus(
            Integer userId,
            String status
    );

    List<Appointment> findByDatum(LocalDate datum);

    List<Appointment> findByUserIdAndDatumAfter(
            Integer userId,
            LocalDate datum
    );

    Optional<Appointment> findFirstByUserIdAndStatusAndTypeAndDatumGreaterThanEqualOrderByDatumAsc(
            Integer userId,
            String status,
            String type,
            LocalDate datum
    );

    Optional<Appointment> findFirstByUserIdAndStatusAndTypeAndDatum(
            Integer userId,
            String status,
            String type,
            LocalDate datum
    );

    // ==========================================
    // GEKOZEN AFSPRAAK OPHALEN MET DATABASE-LOCK
    // ==========================================

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT a
            FROM Appointment a
            WHERE a.id = :appointmentId
            """)
    Optional<Appointment> findByIdForUpdate(
            @Param("appointmentId") Integer appointmentId
    );
}