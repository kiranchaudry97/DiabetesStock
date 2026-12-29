package be.ehb.diabetesstock.dto;

import java.time.LocalDateTime;

public record NotificationResponse(
        Integer id,
        String titel,
        String bericht,
        String type,
        boolean gelezen,
        LocalDateTime aangemaaktOp
) {
}
