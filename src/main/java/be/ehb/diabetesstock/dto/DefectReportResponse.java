
package be.ehb.diabetesstock.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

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
        String opmerking,
        LocalDateTime registratiedatum,

        // Ophaalgegevens
        LocalDate gekozenOphaaldatum,
        LocalDateTime opgehaaldOp,
        List<LocalDate> beschikbareOphaaldata,
        String ophaalperiode
) {}
