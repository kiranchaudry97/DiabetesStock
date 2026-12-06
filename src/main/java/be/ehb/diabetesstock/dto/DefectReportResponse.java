
package be.ehb.diabetesstock.dto;

import java.time.LocalDate;

public record DefectReportResponse(
        Integer id,
        Integer patientId,
        String patientNaam,
        Integer materialId,
        String materialNaam,
        String serienummer,
        LocalDate installatiedatum,
        LocalDate defectdatum,
        String reden,
        String status,
        String opmerking
) {
}
