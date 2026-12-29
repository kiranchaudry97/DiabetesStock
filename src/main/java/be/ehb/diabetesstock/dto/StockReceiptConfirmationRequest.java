package be.ehb.diabetesstock.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record StockReceiptConfirmationRequest(

        @NotNull
        Integer appointmentId,

        @NotNull
        List<@Valid StockReceiptItemRequest> items,

        String opmerking

) {
}