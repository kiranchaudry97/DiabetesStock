
package be.ehb.diabetesstock.dto;

import java.util.List;

public record PatientMaterialNeedResponse(
        Integer patientId,
        String patientNaam,
        List<MaterialNeedResponse> materiaalbehoefte
) {
}
