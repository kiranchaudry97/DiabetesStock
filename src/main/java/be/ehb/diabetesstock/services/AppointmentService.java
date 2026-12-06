package be.ehb.diabetesstock.services;

import be.ehb.diabetesstock.entity.Appointment;
import be.ehb.diabetesstock.repository.AppointmentRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Service
public class AppointmentService {

    private final AppointmentRepository appointmentRepository;

    public AppointmentService(AppointmentRepository appointmentRepository) {
        this.appointmentRepository = appointmentRepository;
    }

    public List<Appointment> findAll() {
        return appointmentRepository.findAll();
    }

    public Optional<Appointment> findById(Integer id) {
        return appointmentRepository.findById(id);
    }

    public List<Appointment> findByUserId(Integer userId) {
        return appointmentRepository.findByUserId(userId);
    }

    public List<Appointment> findByUserIdAndStatus(Integer userId, String status) {
        return appointmentRepository.findByUserIdAndStatus(userId, status);
    }

    public List<Appointment> findByDatum(LocalDate datum) {
        return appointmentRepository.findByDatum(datum);
    }

    public List<Appointment> findFutureAppointments(Integer userId, LocalDate datum) {
        return appointmentRepository.findByUserIdAndDatumAfter(userId, datum);
    }

    public Appointment save(Appointment appointment) {
        return appointmentRepository.save(appointment);
    }

    public void deleteById(Integer id) {
        appointmentRepository.deleteById(id);
    }
}