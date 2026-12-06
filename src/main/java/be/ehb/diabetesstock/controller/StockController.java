
package be.ehb.diabetesstock.controller;

import be.ehb.diabetesstock.dto.StockResponse;
import be.ehb.diabetesstock.entity.Stock;
import be.ehb.diabetesstock.services.StockService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/stocks")
public class StockController {

    private final StockService stockService;

    public StockController(StockService stockService) {
        this.stockService = stockService;
    }

    // De voorraad van een gebruiker ophalen
    @GetMapping("/user/{userId}")
    public List<StockResponse> getStocksByUserId(
            @PathVariable Integer userId) {

        List<Stock> stocks = stockService.findByUserId(userId);

        return stocks.stream()
                .map(stock -> new StockResponse(
                        stock.getId(),
                        stock.getAantal(),
                        stock.getMaterial().getId(),
                        stock.getMaterial().getNaam(),
                        stock.getMaterial().getAantalPerVerpakking(),
                        stock.getMaterial().getGebruiksduurDagen()
                ))
                .toList();
    }
}
