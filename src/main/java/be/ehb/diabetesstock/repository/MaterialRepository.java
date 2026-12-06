package be.ehb.diabetesstock.repository;

import be.ehb.diabetesstock.entity.Material;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface MaterialRepository extends JpaRepository<Material, Integer> {

    Optional<Material> findByNaam(String naam);

    boolean existsByNaam(String naam);
}