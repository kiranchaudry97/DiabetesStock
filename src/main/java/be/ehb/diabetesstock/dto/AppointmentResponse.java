
package be.ehb.diabetesstock.dto;

import java.time.LocalDate;

public record AppointmentResponse(
        Integer id,
        String type,
        LocalDate datum,
        String status,
        String opmerking,
        Integer userId,
        String userNaam
) {
}
