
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

    // ==========================================
    // ALLE AFSPRAKEN OPHALEN
    // ==========================================

    public List<Appointment> findAll() {
        return appointmentRepository.findAll();
    }

    // ==========================================
    // AFSPRAAK OPHALEN OP BASIS VAN ID
    // ==========================================

    public Optional<Appointment> findById(Integer id) {
        return appointmentRepository.findById(id);
    }

    // ==========================================
    // ALLE AFSPRAKEN VAN EEN PATIËNT OPHALEN
    // ==========================================

    public List<Appointment> findByUserId(Integer userId) {
        return appointmentRepository.findByUserId(userId);
    }

    // ==========================================
    // AFSPRAKEN OPHALEN OP BASIS VAN STATUS
    // ==========================================

    public List<Appointment> findByUserIdAndStatus(
            Integer userId,
            String status) {

        return appointmentRepository.findByUserIdAndStatus(
                userId,
                status
        );
    }

    // ==========================================
    // AFSPRAKEN OP EEN BEPAALDE DATUM OPHALEN
    // ==========================================

    public List<Appointment> findByDatum(LocalDate datum) {
        return appointmentRepository.findByDatum(datum);
    }

    // ==========================================
    // TOEKOMSTIGE AFSPRAKEN VAN EEN PATIËNT
    // ==========================================

    public List<Appointment> findFutureAppointments(
            Integer userId,
            LocalDate datum) {

        return appointmentRepository.findByUserIdAndDatumAfter(
                userId,
                datum
        );
    }

    // ==========================================
    // EERSTVOLGENDE MATERIAALOPHALING
    // ==========================================

    public Optional<Appointment> findNextAppointment(Integer userId) {

        LocalDate vandaag = LocalDate.now();

        return appointmentRepository.findByUserId(userId)
                .stream()
                .filter(afspraak ->
                        "MATERIAALOPHALING".equals(afspraak.getType()))
                .filter(afspraak ->
                        "GEPLAND".equals(afspraak.getStatus())
                                || "GEDEELTELIJK_OVERGEDRAGEN".equals(
                                afspraak.getStatus()))
                .filter(afspraak ->
                        !afspraak.getDatum().isBefore(vandaag))
                .min((a, b) ->
                        a.getDatum().compareTo(b.getDatum()));
    }

    // ==========================================
    // AFSPRAAK OPSLAAN
    // ==========================================

    public Appointment save(Appointment appointment) {
        return appointmentRepository.save(appointment);
    }

    // ==========================================
    // AFSPRAAK VERWIJDEREN
    // ==========================================

    public void deleteById(Integer id) {
        appointmentRepository.deleteById(id);
    }
}
