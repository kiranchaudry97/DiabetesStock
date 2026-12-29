
package be.ehb.diabetesstock.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.time.LocalDate;

public record PatientStockReceiptRequest(

        @NotNull
        Integer materialId,

        @NotNull
        @Positive
        Integer aantal,

        @NotNull
        LocalDate datum,

        String opmerking

) {
}
