
package be.ehb.diabetesstock.controller;

import be.ehb.diabetesstock.dto.StockMovementResponse;
import be.ehb.diabetesstock.entity.StockMovement;
import be.ehb.diabetesstock.entity.User;
import be.ehb.diabetesstock.repository.UserRepository;
import be.ehb.diabetesstock.services.StockMovementService;
import be.ehb.diabetesstock.dto.InitialStockRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/stock-movements")
public class StockMovementController {

    private final StockMovementService stockMovementService;
    private final UserRepository userRepository;

    public StockMovementController(
            StockMovementService stockMovementService,
            UserRepository userRepository) {

        this.stockMovementService = stockMovementService;
        this.userRepository = userRepository;
    }

    // ==========================================
    // VOORRAADGESCHIEDENIS VAN EEN GEBRUIKER
    // ==========================================

    @GetMapping("/user/{userId}")
    public List<StockMovementResponse> getMovementsByUserId(
            @PathVariable Integer userId,
            Authentication authentication) {

        // Ingelogde gebruiker ophalen
        User ingelogdeUser = userRepository
                .findByEmail(authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Gebruiker niet gevonden."
                ));

        boolean isPatient =
                "PATIENT".equals(ingelogdeUser.getRol());

        boolean isCaregiver =
                "CAREGIVER".equals(ingelogdeUser.getRol());

        // Alleen patiënten en zorgverleners hebben toegang
        if (!isPatient && !isCaregiver) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Geen toegang."
            );
        }

        // Patiënt mag alleen eigen geschiedenis bekijken
        if (isPatient
                && !ingelogdeUser.getId().equals(userId)) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Je mag alleen je eigen voorraadgeschiedenis bekijken."
            );
        }

        // Controleren of de opgegeven gebruiker bestaat
        User doelGebruiker = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Gebruiker niet gevonden."
                ));

        // Controleren of de opgegeven gebruiker een patiënt is
        if (!"PATIENT".equals(doelGebruiker.getRol())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "De opgegeven gebruiker is geen patiënt."
            );
        }

        // Voorraadbewegingen ophalen
        List<StockMovement> movements =
                stockMovementService.findByUserId(userId);

        // Omzetten naar response DTO
        return movements.stream()
                .map(movement -> new StockMovementResponse(
                        movement.getId(),
                        movement.getMaterial().getNaam(),
                        movement.getType(),
                        movement.getAantal(),
                        movement.getDatum(),
                        movement.getOpmerking(),

                        movement.getUitgevoerdDoor().getId(),
                        movement.getUitgevoerdDoor().getNaam(),

                        movement.getVanUser() != null
                                ? movement.getVanUser().getId()
                                : null,

                        movement.getVanUser() != null
                                ? movement.getVanUser().getNaam()
                                : null,

                        movement.getNaarUser() != null
                                ? movement.getNaarUser().getId()
                                : null,

                        movement.getNaarUser() != null
                                ? movement.getNaarUser().getNaam()
                                : null
                ))
                .toList();
    }
}
