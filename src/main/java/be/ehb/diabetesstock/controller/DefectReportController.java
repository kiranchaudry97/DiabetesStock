
package be.ehb.diabetesstock.controller;

import be.ehb.diabetesstock.dto.DefectReportResponse;
import be.ehb.diabetesstock.entity.DefectReport;
import be.ehb.diabetesstock.services.DefectReportService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/defect-reports")
public class DefectReportController {

    private final DefectReportService defectReportService;

    public DefectReportController(DefectReportService defectReportService) {
        this.defectReportService = defectReportService;
    }

    @GetMapping("/patient/{patientId}")
    public List<DefectReportResponse> getDefectReportsByPatientId(
            @PathVariable Integer patientId) {

        List<DefectReport> reports =
                defectReportService.findByPatientId(patientId);

        return reports.stream()
                .map(report -> new DefectReportResponse(
                        report.getId(),
                        report.getPatient().getId(),
                        report.getPatient().getNaam(),
                        report.getMaterial().getId(),
                        report.getMaterial().getNaam(),
                        report.getSerienummer(),
                        report.getInstallatiedatum(),
                        report.getDefectdatum(),
                        report.getReden(),
                        report.getStatus(),
                        report.getOpmerking()
                ))
                .toList();
    }
}
