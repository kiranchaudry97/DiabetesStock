package be.ehb.diabetesstock.repository;

import be.ehb.diabetesstock.entity.Stock;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface StockRepository extends JpaRepository<Stock, Integer> {

    // ==========================================
    // PATIËNTVOORRAAD OPHALEN
    // ==========================================

    List<Stock> findByUserId(Integer userId);

    Optional<Stock> findByUserIdAndMaterialId(
            Integer userId,
            Integer materialId
    );

    boolean existsByUserIdAndMaterialId(
            Integer userId,
            Integer materialId
    );


    // ==========================================
    // PATIËNTVOORRAAD OPHALEN MET DATABASE-LOCK
    // ==========================================

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT s
            FROM Stock s
            WHERE s.user.id = :userId
            AND s.material.id = :materialId
            """)
    Optional<Stock> findPatientStockForUpdate(
            @Param("userId") Integer userId,
            @Param("materialId") Integer materialId
    );


    // ==========================================
    // GEDEELDE ALGEMENE VOORRAAD OPHALEN
    // ==========================================

    List<Stock> findByUserIsNull();

    Optional<Stock> findByUserIsNullAndMaterialId(
            Integer materialId
    );

    boolean existsByUserIsNullAndMaterialId(
            Integer materialId
    );


    // ==========================================
    // GEDEELDE ALGEMENE VOORRAAD MET DATABASE-LOCK
    // ==========================================

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT s
            FROM Stock s
            WHERE s.user IS NULL
            AND s.material.id = :materialId
            """)
    Optional<Stock> findGeneralStockForUpdate(
            @Param("materialId") Integer materialId
    );
}