package be.ehb.diabetesstock.services;

import be.ehb.diabetesstock.entity.Stock;
import be.ehb.diabetesstock.repository.StockRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class StockService {

    private final StockRepository stockRepository;

    public StockService(StockRepository stockRepository) {
        this.stockRepository = stockRepository;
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

    public Optional<Stock> findByUserIdAndMaterialId(Integer userId, Integer materialId) {
        return stockRepository.findByUserIdAndMaterialId(userId, materialId);
    }

    public boolean existsByUserIdAndMaterialId(Integer userId, Integer materialId) {
        return stockRepository.existsByUserIdAndMaterialId(userId, materialId);
    }

    public Stock save(Stock stock) {
        return stockRepository.save(stock);
    }

    public void deleteById(Integer id) {
        stockRepository.deleteById(id);
    }
}