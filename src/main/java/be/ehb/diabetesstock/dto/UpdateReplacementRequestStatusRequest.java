package be.ehb.diabetesstock.dto;

import jakarta.validation.constraints.NotBlank;

public record UpdateReplacementRequestStatusRequest(
        @NotBlank String status
) {
}