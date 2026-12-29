
package be.ehb.diabetesstock.repository;

import be.ehb.diabetesstock.entity.DefectReport;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DefectReportRepository
        extends JpaRepository<DefectReport, Integer> {

    List<DefectReport> findByPatientId(Integer patientId);

    List<DefectReport> findByPatientIdAndStatus(
            Integer patientId,
            String status
    );

    List<DefectReport> findByStatus(String status);

    boolean existsBySerienummer(String serienummer);
}
