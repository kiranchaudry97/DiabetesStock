
package be.ehb.diabetesstock.controller;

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
    public List<StockMovement> getMovementsByUserId(
            @PathVariable Integer userId) {

        return stockMovementService.findByUitgevoerdDoorId(userId);
    }
}
