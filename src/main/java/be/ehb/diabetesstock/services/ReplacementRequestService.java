package be.ehb.diabetesstock.services;

import be.ehb.diabetesstock.entity.ReplacementRequest;
import be.ehb.diabetesstock.repository.ReplacementRequestRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class ReplacementRequestService {

    private final ReplacementRequestRepository replacementRequestRepository;

    public ReplacementRequestService(
            ReplacementRequestRepository replacementRequestRepository) {
        this.replacementRequestRepository = replacementRequestRepository;
    }

    public List<ReplacementRequest> findAll() {
        return replacementRequestRepository.findAll();
    }

    public Optional<ReplacementRequest> findById(Integer id) {
        return replacementRequestRepository.findById(id);
    }

    public List<ReplacementRequest> findByPatientId(Integer patientId) {
        return replacementRequestRepository.findByDefectReportPatientId(patientId);
    }

    public List<ReplacementRequest> findByBehandelaarId(Integer behandelaarId) {
        return replacementRequestRepository.findByBehandelaarId(behandelaarId);
    }

    public List<ReplacementRequest> findByStatus(String status) {
        return replacementRequestRepository.findByStatus(status);
    }

    public List<ReplacementRequest> findByDefectReportId(Integer defectReportId) {
        return replacementRequestRepository.findByDefectReportId(defectReportId);
    }

    public ReplacementRequest save(ReplacementRequest replacementRequest) {
        return replacementRequestRepository.save(replacementRequest);
    }

    public void deleteById(Integer id) {
        replacementRequestRepository.deleteById(id);
    }
}