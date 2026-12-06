
package be.ehb.diabetesstock.controller;

import be.ehb.diabetesstock.entity.Material;
import be.ehb.diabetesstock.services.MaterialService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/materials")
public class MaterialController {

    private final MaterialService materialService;

    public MaterialController(MaterialService materialService) {
        this.materialService = materialService;
    }

    // Alle materialen ophalen
    @GetMapping
    public List<Material> getAllMaterials() {
        return materialService.findAll();
    }
}
