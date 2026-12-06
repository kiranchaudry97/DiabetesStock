
package be.ehb.diabetesstock.controller;

import be.ehb.diabetesstock.dto.StockMovementResponse;
import be.ehb.diabetesstock.entity.StockMovement;
import be.ehb.diabetesstock.services.StockMovementService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/stock-movements")
public class StockMovementController {

    private final StockMovementService stockMovementService;

    public StockMovementController(
            StockMovementService stockMovementService) {
        this.stockMovementService = stockMovementService;
    }

    // Alle voorraadbewegingen van een gebruiker ophalen
    @GetMapping("/user/{userId}")
    public List<StockMovementResponse> getMovementsByUserId(
            @PathVariable Integer userId) {

        List<StockMovement> movements =
                stockMovementService.findByUitgevoerdDoorId(userId);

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
                                ? movement.getVanUser().getId() : null,
                        movement.getVanUser() != null
                                ? movement.getVanUser().getNaam() : null,
                        movement.getNaarUser() != null
                                ? movement.getNaarUser().getId() : null,
                        movement.getNaarUser() != null
                                ? movement.getNaarUser().getNaam() : null
                ))
                .toList();
    }
}
