package be.ehb.diabetesstock.services;

import be.ehb.diabetesstock.entity.DefectReport;
import be.ehb.diabetesstock.repository.DefectReportRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class DefectReportService {

    private final DefectReportRepository defectReportRepository;

    public DefectReportService(DefectReportRepository defectReportRepository) {
        this.defectReportRepository = defectReportRepository;
    }

    public List<DefectReport> findAll() {
        return defectReportRepository.findAll();
    }

    public Optional<DefectReport> findById(Integer id) {
        return defectReportRepository.findById(id);
    }

    public List<DefectReport> findByPatientId(Integer patientId) {
        return defectReportRepository.findByPatientId(patientId);
    }

    public List<DefectReport> findByPatientIdAndStatus(Integer patientId, String status) {
        return defectReportRepository.findByPatientIdAndStatus(patientId, status);
    }

    public List<DefectReport> findByStatus(String status) {
        return defectReportRepository.findByStatus(status);
    }

    public boolean existsBySerienummer(String serienummer) {
        return defectReportRepository.existsBySerienummer(serienummer);
    }

    public DefectReport save(DefectReport defectReport) {
        return defectReportRepository.save(defectReport);
    }

    public void deleteById(Integer id) {
        defectReportRepository.deleteById(id);
    }
}