
package be.ehb.diabetesstock.repository;

import be.ehb.diabetesstock.entity.DefectPickupOption;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface DefectPickupOptionRepository
        extends JpaRepository<DefectPickupOption, Integer> {

    // Alle ophaaldata van een defectmelding ophalen
    List<DefectPickupOption>
    findByDefectReportIdOrderByOphaaldatumAsc(Integer reportId);

    // Controleren of een datum al bestaat
    boolean existsByDefectReportIdAndOphaaldatum(
            Integer reportId,
            LocalDate ophaaldatum
    );

    // Alle voorgestelde datums van een defectmelding verwijderen
    void deleteByDefectReportId(Integer reportId);
}
