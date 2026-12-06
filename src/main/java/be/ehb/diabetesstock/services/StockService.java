
package be.ehb.diabetesstock.services;

import be.ehb.diabetesstock.entity.Material;
import be.ehb.diabetesstock.entity.Stock;
import be.ehb.diabetesstock.entity.StockMovement;
import be.ehb.diabetesstock.entity.User;
import be.ehb.diabetesstock.repository.MaterialRepository;
import be.ehb.diabetesstock.repository.StockRepository;
import be.ehb.diabetesstock.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Service
public class StockService {

    private final StockRepository stockRepository;
    private final UserRepository userRepository;
    private final MaterialRepository materialRepository;
    private final StockMovementService stockMovementService;

    public StockService(
            StockRepository stockRepository,
            UserRepository userRepository,
            MaterialRepository materialRepository,
            StockMovementService stockMovementService) {

        this.stockRepository = stockRepository;
        this.userRepository = userRepository;
        this.materialRepository = materialRepository;
        this.stockMovementService = stockMovementService;
    }

    public List<Stock> findAll() {
        return stockRepository.findAll();
    }

    public Optional<Stock> findById(Integer id) {
        return stockRepository.findById(id);
    }

    public List<Stock> findByUserId(Integer userId) {
        return stockRepository.findByUserId(userId);
    }

    public Optional<Stock> findByUserIdAndMaterialId(
            Integer userId, Integer materialId) {

        return stockRepository.findByUserIdAndMaterialId(userId, materialId);
    }

    public boolean existsByUserIdAndMaterialId(
            Integer userId, Integer materialId) {

        return stockRepository.existsByUserIdAndMaterialId(userId, materialId);
    }

    public Stock save(Stock stock) {
        return stockRepository.save(stock);
    }

    public void deleteById(Integer id) {
        stockRepository.deleteById(id);
    }

    @Transactional
    public Stock registreerOntvangst(
            Integer userId,
            Integer materialId,
            Integer aantal,
            Integer uitgevoerdDoorUserId,
            String opmerking) {

        if (aantal == null || aantal <= 0) {
            throw new IllegalArgumentException(
                    "Het ontvangen aantal moet groter zijn dan nul."
            );
        }

        User ontvanger = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Gebruiker niet gevonden."
                ));

        User uitvoerder = userRepository.findById(uitgevoerdDoorUserId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Uitvoerder niet gevonden."
                ));

        Material material = materialRepository.findById(materialId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Materiaal niet gevonden."
                ));

        Stock stock = stockRepository
                .findByUserIdAndMaterialId(userId, materialId)
                .orElseGet(() -> {
                    Stock newStock = new Stock();
                    newStock.setUser(ontvanger);
                    newStock.setMaterial(material);
                    newStock.setAantal(0);
                    return newStock;
                });

        stock.setAantal(stock.getAantal() + aantal);

        Stock savedStock = stockRepository.save(stock);

        StockMovement movement = new StockMovement();
        movement.setMaterial(material);
        movement.setType("ONTVANGST");
        movement.setAantal(aantal);
        movement.setDatum(LocalDateTime.now());
        movement.setUitgevoerdDoor(uitvoerder);
        movement.setVanUser(null);
        movement.setNaarUser(ontvanger);
        movement.setOpmerking(opmerking);

        stockMovementService.save(movement);

        return savedStock;
    }
}
