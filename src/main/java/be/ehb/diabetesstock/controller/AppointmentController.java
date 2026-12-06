
package be.ehb.diabetesstock.controller;

import be.ehb.diabetesstock.dto.AppointmentResponse;
import be.ehb.diabetesstock.entity.Appointment;
import be.ehb.diabetesstock.services.AppointmentService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/appointments")
public class AppointmentController {

    private final AppointmentService appointmentService;

    public AppointmentController(AppointmentService appointmentService) {
        this.appointmentService = appointmentService;
    }

    // Alle afspraken van een gebruiker ophalen
    @GetMapping("/user/{userId}")
    public List<AppointmentResponse> getAppointmentsByUserId(
            @PathVariable Integer userId) {

        List<Appointment> appointments =
                appointmentService.findByUserId(userId);

        return appointments.stream()
                .map(appointment -> new AppointmentResponse(
                        appointment.getId(),
                        appointment.getType(),
                        appointment.getDatum(),
                        appointment.getStatus(),
                        appointment.getOpmerking(),
                        appointment.getUser().getId(),
                        appointment.getUser().getNaam()
                ))
                .toList();
    }
}

