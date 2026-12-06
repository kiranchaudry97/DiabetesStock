package be.ehb.diabetesstock.services;

import be.ehb.diabetesstock.entity.Material;
import be.ehb.diabetesstock.repository.MaterialRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class MaterialService {

    private final MaterialRepository materialRepository;

    public MaterialService(MaterialRepository materialRepository) {
        this.materialRepository = materialRepository;
    }

    public List<Material> findAll() {
        return materialRepository.findAll();
    }

    public Optional<Material> findById(Integer id) {
        return materialRepository.findById(id);
    }

    public Optional<Material> findByNaam(String naam) {
        return materialRepository.findByNaam(naam);
    }

    public boolean existsByNaam(String naam) {
        return materialRepository.existsByNaam(naam);
    }

    public Material save(Material material) {
        return materialRepository.save(material);
    }

    public void deleteById(Integer id) {
        materialRepository.deleteById(id);
    }
}