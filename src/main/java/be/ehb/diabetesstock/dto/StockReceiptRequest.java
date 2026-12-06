
package be.ehb.diabetesstock.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record StockReceiptRequest(

        @NotNull
        Integer userId,

        @NotNull
        Integer materialId,

        @NotNull
        @Positive
        Integer aantal,

        @NotNull
        Integer uitgevoerdDoorUserId,

        String opmerking

) {
}
