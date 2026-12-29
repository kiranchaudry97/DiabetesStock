
package be.ehb.diabetesstock.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.util.List;

public record DefectPickupOptionsRequest(

        @NotEmpty(message = "Geef minstens één ophaaldatum op.")
        List<@NotNull LocalDate> beschikbareOphaaldata

) {}
