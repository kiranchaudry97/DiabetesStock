
package be.ehb.diabetesstock.dto;

import jakarta.validation.constraints.FutureOrPresent;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record ReplacementRequestRequest(

        @NotNull
        @Positive
        Integer defectReportId,

        @NotNull
        @FutureOrPresent
        LocalDate ophaaldatum,

        @Size(max = 255)
        String opmerking
) {}

