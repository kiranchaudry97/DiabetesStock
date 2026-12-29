package be.ehb.diabetesstock.dto;

import java.time.LocalDate;

public record MaterialNeedResponse(
        Integer materialId,
        String materialNaam,
        Integer voorraad,
        Integer benodigd,
        Integer tekort,
        Integer aantalPerVerpakking,
        Integer verpakkingenBenodigd,
        Integer verpakkingenTekort,
        LocalDate periodeStart,
        LocalDate periodeEinde,
        LocalDate geldigheidsdatum
) {
}