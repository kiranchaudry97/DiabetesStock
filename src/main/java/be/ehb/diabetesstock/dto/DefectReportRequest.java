
package be.ehb.diabetesstock.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record DefectReportRequest(

        @NotNull
        @Positive
        Integer patientId,

        @NotNull
        @Positive
        Integer materialId,

        @NotBlank
        @Size(max = 100)
        String serienummer,

        @NotNull
        @PastOrPresent
        LocalDate installatiedatum,

        @NotNull
        @PastOrPresent
        LocalDate defectdatum,

        @NotBlank
        @Size(max = 255)
        String reden,

        @Size(max = 255)
        String opmerking

) {}
