
package be.ehb.diabetesstock.controller;

import be.ehb.diabetesstock.dto.StockReceiptRequest;
import be.ehb.diabetesstock.entity.Stock;
import be.ehb.diabetesstock.services.StockService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/stocks")
public class StockReceiptController {

    private final StockService stockService;

    public StockReceiptController(StockService stockService) {
        this.stockService = stockService;
    }

    @PostMapping("/receive")
    @ResponseStatus(HttpStatus.CREATED)
    public Stock receiveMaterial(
            @Valid @RequestBody StockReceiptRequest request) {

        return stockService.registreerOntvangst(
                request.userId(),
                request.materialId(),
                request.aantal(),
                request.uitgevoerdDoorUserId(),
                request.opmerking()
        );
    }
}
