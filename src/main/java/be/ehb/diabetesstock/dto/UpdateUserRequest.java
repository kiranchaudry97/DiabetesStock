
package be.ehb.diabetesstock.dto;

public record UpdateUserRequest(
        String voornaam,
        String achternaam,
        String email,
        String rijksregisternummer
) {
}
