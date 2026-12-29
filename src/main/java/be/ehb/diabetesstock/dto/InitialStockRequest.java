
package be.ehb.diabetesstock.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

public record InitialStockRequest(

        @NotNull
        @PositiveOrZero
        Integer sensorAantal,

        @NotNull
        @PositiveOrZero
        Integer infusiesetAantal,

        @NotNull
        @PositiveOrZero
        Integer reservoirAantal

) {
}
