
package be.ehb.diabetesstock.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record StockTransferRequest(

        @NotNull
        Integer patientId,

        @NotNull
        Integer appointmentId,

        @NotEmpty
        List<@Valid StockTransferItemRequest> items,

        String opmerking

) {
}
