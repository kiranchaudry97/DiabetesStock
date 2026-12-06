
package be.ehb.diabetesstock.dto;

import java.time.LocalDateTime;

public record StockMovementResponse(
        Integer id,
        String materialNaam,
        String type,
        Integer aantal,
        LocalDateTime datum,
        String opmerking,
        Integer uitgevoerdDoorId,
        String uitgevoerdDoorNaam,
        Integer vanUserId,
        String vanUserNaam,
        Integer naarUserId,
        String naarUserNaam
) {
}
