
package be.ehb.diabetesstock.controller;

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
    public List<Appointment> getAppointmentsByUserId(
            @PathVariable Integer userId) {

        return appointmentService.findByUserId(userId);
    }
}
