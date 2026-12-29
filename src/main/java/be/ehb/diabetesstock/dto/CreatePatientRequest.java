
package be.ehb.diabetesstock.dto;

public record CreatePatientRequest(
        String naam,
        String email,
        String rijksregisternummer
) {
}
