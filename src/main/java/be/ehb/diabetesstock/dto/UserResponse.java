package be.ehb.diabetesstock.dto;

public record UserResponse(
        Integer id,
        String naam,
        String email,
        String rol,
        String rijksregisternummer,
        boolean actief
) {
}