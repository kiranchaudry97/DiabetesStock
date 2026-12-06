
package be.ehb.diabetesstock.dto;

public record StockResponse(
        Integer id,
        Integer aantal,
        Integer materialId,
        String materialNaam,
        Integer aantalPerVerpakking,
        Integer gebruiksduurDagen
) {
}
