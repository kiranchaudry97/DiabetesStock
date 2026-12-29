
package be.ehb.diabetesstock.repository;

import be.ehb.diabetesstock.entity.ReplacementRequest;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ReplacementRequestRepository
        extends JpaRepository<ReplacementRequest, Integer> {

    List<ReplacementRequest> findByDefectReportPatientId(Integer patientId);

    List<ReplacementRequest> findByBehandelaarId(Integer behandelaarId);

    List<ReplacementRequest> findByStatus(String status);

    List<ReplacementRequest> findByDefectReportId(Integer defectReportId);
}
