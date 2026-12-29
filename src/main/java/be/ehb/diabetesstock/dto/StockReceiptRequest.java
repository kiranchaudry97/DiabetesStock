
package be.ehb.diabetesstock.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record StockReceiptRequest(

        @NotNull
        Integer materialId,

        @NotNull
        @Positive
        Integer aantal,

        String opmerking

) {
}
