
package be.ehb.diabetesstock.dto;

public record PatientCaregiverResponse(
        Integer id,
        Integer patientId,
        String patientNaam,
        Integer caregiverId,
        String caregiverNaam
) {
}
