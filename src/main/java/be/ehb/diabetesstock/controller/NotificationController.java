package be.ehb.diabetesstock.controller;

import be.ehb.diabetesstock.dto.NotificationResponse;
import be.ehb.diabetesstock.entity.User;
import be.ehb.diabetesstock.repository.UserRepository;
import be.ehb.diabetesstock.services.NotificationService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;
    private final UserRepository userRepository;

    public NotificationController(
            NotificationService notificationService,
            UserRepository userRepository) {
        this.notificationService = notificationService;
        this.userRepository = userRepository;
    }

    private User haalIngelogdePatientOp(
            Authentication authentication) {

        if (authentication == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Je moet ingelogd zijn."
            );
        }

        User user = userRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Gebruiker niet gevonden."
                ));

        if (!"PATIENT".equalsIgnoreCase(user.getRol())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Alleen patiënten kunnen hun notificaties bekijken."
            );
        }

        return user;
    }

    // GET /api/notifications
    // Bij het openen worden alle notificaties als gelezen gemarkeerd.
    @GetMapping
    public List<NotificationResponse> getNotifications(
            Authentication authentication) {

        User patient = haalIngelogdePatientOp(authentication);

        return notificationService
                .haalOpEnMarkeerAlsGelezen(patient.getId());
    }

    // GET /api/notifications/unread-count
    @GetMapping("/unread-count")
    public Map<String, Long> getUnreadCount(
            Authentication authentication) {

        User patient = haalIngelogdePatientOp(authentication);

        return Map.of(
                "count",
                notificationService.telOngelezen(patient.getId())
        );
    }
}
