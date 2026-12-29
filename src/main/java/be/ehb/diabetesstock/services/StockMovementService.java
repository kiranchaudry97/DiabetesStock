
package be.ehb.diabetesstock.services;

import be.ehb.diabetesstock.entity.StockMovement;
import be.ehb.diabetesstock.repository.StockMovementRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
public class StockMovementService {

    private final StockMovementRepository stockMovementRepository;

    public StockMovementService(
            StockMovementRepository stockMovementRepository) {
        this.stockMovementRepository = stockMovementRepository;
    }

    public List<StockMovement> findAll() {
        return stockMovementRepository.findAll();
    }

    public Optional<StockMovement> findById(Integer id) {
        return stockMovementRepository.findById(id);
    }

    public List<StockMovement> findByMaterialId(Integer materialId) {
        return stockMovementRepository.findByMaterialId(materialId);
    }

    public List<StockMovement> findByUitgevoerdDoorId(Integer userId) {
        return stockMovementRepository.findByUitgevoerdDoorId(userId);
    }

    public List<StockMovement> findByVanUserId(Integer userId) {
        return stockMovementRepository.findByVanUserId(userId);
    }

    public List<StockMovement> findByNaarUserId(Integer userId) {
        return stockMovementRepository.findByNaarUserId(userId);
    }

    // Volledige voorraadgeschiedenis van een gebruiker
    // Nieuwste voorraadbewegingen eerst
    public List<StockMovement> findByUserId(Integer userId) {
        return stockMovementRepository
                .findByUitgevoerdDoorIdOrVanUserIdOrNaarUserIdOrderByDatumDesc(
                        userId,
                        userId,
                        userId
                );
    }

    @Transactional
    public StockMovement save(StockMovement stockMovement) {
        return stockMovementRepository.save(stockMovement);
    }

    public void deleteById(Integer id) {
        stockMovementRepository.deleteById(id);
    }
}
