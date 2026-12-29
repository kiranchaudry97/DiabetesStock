package be.ehb.diabetesstock.dto;

import java.time.LocalDateTime;

public record PatientInvitationInfoResponse(
        String naam,
        String email,
        LocalDateTime verlooptOp
) {
}