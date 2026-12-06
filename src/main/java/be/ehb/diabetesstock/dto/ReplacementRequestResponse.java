
package be.ehb.diabetesstock.dto;

import java.time.LocalDate;

public record ReplacementRequestResponse(
        Integer id,
        Integer defectReportId,
        String serienummer,
        String defectReden,
        String defectStatus,
        Integer appointmentId,
        LocalDate appointmentDatum,
        String appointmentStatus,
        Integer behandelaarId,
        String behandelaarNaam,
        Integer aantal,
        String status,
        LocalDate aanvraagdatum,
        String opmerking
) {
}
