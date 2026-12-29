
package be.ehb.diabetesstock.dto;

public record ChangePasswordRequest(
        String huidigWachtwoord,
        String nieuwWachtwoord,
        String bevestigWachtwoord
) {
}
