
package be.ehb.diabetesstock.controller;

import be.ehb.diabetesstock.entity.DefectReport;
import be.ehb.diabetesstock.services.DefectReportService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/defect-reports")
public class DefectReportController {

    private final DefectReportService defectReportService;

    public DefectReportController(DefectReportService defectReportService) {
        this.defectReportService = defectReportService;
    }

    // Alle defectmeldingen van een patiënt ophalen
    @GetMapping("/patient/{patientId}")
    public List<DefectReport> getDefectReportsByPatientId(
            @PathVariable Integer patientId) {

        return defectReportService.findByPatientId(patientId);
    }
}
