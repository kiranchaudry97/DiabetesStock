

package be.ehb.diabetesstock.dto;

import jakarta.validation.constraints.FutureOrPresent;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record AppointmentRequest(

        @NotBlank(message = "Het afspraaktype is verplicht.")
        @Size(max = 50, message = "Het afspraaktype mag maximaal 50 tekens bevatten.")
        String type,

        @NotNull(message = "De afspraakdatum is verplicht.")
        @FutureOrPresent(message = "De afspraakdatum mag niet in het verleden liggen.")
        LocalDate datum,

        @Size(max = 30, message = "De status mag maximaal 30 tekens bevatten.")
        String status,

        @Size(max = 255, message = "De opmerking mag maximaal 255 tekens bevatten.")
        String opmerking

) {}
