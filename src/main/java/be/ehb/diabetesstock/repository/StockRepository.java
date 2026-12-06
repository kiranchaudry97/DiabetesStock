package be.ehb.diabetesstock.repository;

import be.ehb.diabetesstock.entity.Stock;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface StockRepository extends JpaRepository<Stock, Integer> {

    List<Stock> findByUserId(Integer userId);

    Optional<Stock> findByUserIdAndMaterialId(Integer userId, Integer materialId);

    boolean existsByUserIdAndMaterialId(Integer userId, Integer materialId);
}