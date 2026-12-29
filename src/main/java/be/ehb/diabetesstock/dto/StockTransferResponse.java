
package be.ehb.diabetesstock.dto;

public record StockTransferResponse(
        Integer zorgverlenerId,
        Integer patientId,
        Integer materialId,
        String materialNaam,
        Integer aantalOvergedragen,
        Integer voorraadZorgverlener,
        Integer voorraadPatient,
        String type
) {
}
