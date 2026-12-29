
package be.ehb.diabetesstock.dto;

import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

public record ChooseDefectPickupDateRequest(

        @NotNull(message = "Kies een ophaaldatum.")
        LocalDate ophaaldatum

) {}
