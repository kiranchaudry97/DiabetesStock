
package be.ehb.diabetesstock.services;

import be.ehb.diabetesstock.entity.DefectReport;
import be.ehb.diabetesstock.repository.DefectReportRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;

@Service
public class DefectReportService {

    private final DefectReportRepository defectReportRepository;

    // Alle toegestane statussen
    private static final Set<String> TOEGESTANE_STATUSSEN = Set.of(
            "NIEUW",
            "IN_BEHANDELING",
            "WACHT_OP_PATIENT",
            "AFSPRAAK_BEVESTIGD",
            "OPGEHAALD",
            "AFGEHANDELD"
    );

    public DefectReportService(
            DefectReportRepository defectReportRepository) {

        this.defectReportRepository = defectReportRepository;
    }

    // ==========================================
    // ALLE DEFECTMELDINGEN OPHALEN
    // ==========================================

    public List<DefectReport> findAll() {
        return defectReportRepository.findAll();
    }

    // ==========================================
    // DEFECTMELDING OPHALEN VIA ID
    // ==========================================

    public Optional<DefectReport> findById(Integer id) {
        return defectReportRepository.findById(id);
    }

    // ==========================================
    // DEFECTMELDINGEN VAN EEN PATIËNT
    // ==========================================

    public List<DefectReport> findByPatientId(Integer patientId) {
        return defectReportRepository.findByPatientId(patientId);
    }

    // ==========================================
    // DEFECTMELDINGEN VAN EEN PATIËNT
    // OP BASIS VAN STATUS
    // ==========================================

    public List<DefectReport> findByPatientIdAndStatus(
            Integer patientId,
            String status) {

        return defectReportRepository.findByPatientIdAndStatus(
                patientId,
                status
        );
    }

    // ==========================================
    // DEFECTMELDINGEN OP BASIS VAN STATUS
    // ==========================================

    public List<DefectReport> findByStatus(String status) {
        return defectReportRepository.findByStatus(status);
    }

    // ==========================================
    // CONTROLEREN OF SERIENUMMER BESTAAT
    // ==========================================

    public boolean existsBySerienummer(String serienummer) {
        return defectReportRepository.existsBySerienummer(serienummer);
    }

    // ==========================================
    // NIEUWE DEFECTMELDING REGISTREREN
    // ==========================================

    @Transactional
    public DefectReport registreerDefectmelding(
            DefectReport defectReport) {

        // Serienummer controleren
        if (defectReport.getSerienummer() == null
                || defectReport.getSerienummer().isBlank()) {

            throw new IllegalArgumentException(
                    "Serienummer is verplicht."
            );
        }

        // Installatiedatum controleren
        if (defectReport.getInstallatiedatum() == null) {

            throw new IllegalArgumentException(
                    "Installatiedatum is verplicht."
            );
        }

        // Defectdatum controleren
        if (defectReport.getDefectdatum() == null) {

            throw new IllegalArgumentException(
                    "Defectdatum is verplicht."
            );
        }

        // Reden controleren
        if (defectReport.getReden() == null
                || defectReport.getReden().isBlank()) {

            throw new IllegalArgumentException(
                    "Reden van het defect is verplicht."
            );
        }

        // Datums mogen niet in de toekomst liggen
        LocalDate vandaag = LocalDate.now();

        if (defectReport.getInstallatiedatum().isAfter(vandaag)
                || defectReport.getDefectdatum().isAfter(vandaag)) {

            throw new IllegalArgumentException(
                    "Datums mogen niet in de toekomst liggen."
            );
        }

        // Defectdatum mag niet vóór installatiedatum liggen
        if (defectReport.getDefectdatum()
                .isBefore(defectReport.getInstallatiedatum())) {

            throw new IllegalArgumentException(
                    "De defectdatum mag niet vóór de installatiedatum liggen."
            );
        }

        // Serienummer normaliseren
        String serienummer = defectReport.getSerienummer().trim();

        defectReport.setSerienummer(serienummer);

        // Controleren op een bestaand serienummer
        if (existsBySerienummer(serienummer)) {

            throw new IllegalArgumentException(
                    "Er bestaat al een defectmelding met dit serienummer."
            );
        }

        // Nieuwe defectmelding krijgt automatisch status NIEUW
        defectReport.setStatus("NIEUW");

        // Ophaalgegevens worden pas later ingevuld
        defectReport.setGekozenOphaaldatum(null);
        defectReport.setOpgehaaldOp(null);

        return defectReportRepository.save(defectReport);
    }

    // ==========================================
    // STATUS VAN DEFECTMELDING WIJZIGEN
    // ==========================================

    @Transactional
    public DefectReport wijzigStatus(
            Integer defectReportId,
            String nieuweStatus) {

        // Defectmelding ophalen
        DefectReport report =
                defectReportRepository.findById(defectReportId)
                        .orElseThrow(() ->
                                new IllegalArgumentException(
                                        "Defectmelding niet gevonden."
                                ));

        // Status controleren
        if (nieuweStatus == null || nieuweStatus.isBlank()) {

            throw new IllegalArgumentException(
                    "Status is verplicht."
            );
        }

        // Status normaliseren
        String status = nieuweStatus.trim().toUpperCase();

        // Alleen toegestane statussen toelaten
        if (!TOEGESTANE_STATUSSEN.contains(status)) {

            throw new IllegalArgumentException(
                    "Ongeldige status. Toegestane statussen zijn: "
                            + TOEGESTANE_STATUSSEN
            );
        }

        // Huidige status ophalen
        String huidigeStatus = report.getStatus();

        // Statusovergang controleren
        if (!isToegestaneStatusOvergang(huidigeStatus, status)) {

            throw new IllegalArgumentException(
                    "Deze statusovergang is niet toegestaan."
            );
        }

        // Afspraak mag alleen bevestigd worden
        // via de aparte functie nadat de patiënt een datum kiest
        if ("AFSPRAAK_BEVESTIGD".equals(status)) {

            throw new IllegalArgumentException(
                    "De patiënt moet de ophaaldatum kiezen via de aparte ophaalfunctie."
            );
        }

        // Effectieve ophaling mag niet via gewone statuswijziging
        if ("OPGEHAALD".equals(status)) {

            throw new IllegalArgumentException(
                    "Registreer de ophaling via de aparte ophaalfunctie."
            );
        }

        // Melding afronden mag niet via gewone statuswijziging
        if ("AFGEHANDELD".equals(status)) {

            throw new IllegalArgumentException(
                    "Rond de melding af via de aparte afrondfunctie nadat de ophaling geregistreerd is."
            );
        }

        // Status aanpassen
        report.setStatus(status);

        return defectReportRepository.save(report);
    }

    // ==========================================
    // TOEGESTANE STATUSOVERGANGEN
    // ==========================================

    private boolean isToegestaneStatusOvergang(
            String huidigeStatus,
            String nieuweStatus) {

        if (huidigeStatus == null || nieuweStatus == null) {
            return false;
        }

        return switch (huidigeStatus) {

            case "NIEUW" ->
                    nieuweStatus.equals("IN_BEHANDELING")
                            || nieuweStatus.equals("WACHT_OP_PATIENT");

            case "IN_BEHANDELING" ->
                    nieuweStatus.equals("WACHT_OP_PATIENT");

            case "WACHT_OP_PATIENT" ->
                    nieuweStatus.equals("IN_BEHANDELING");

            // Deze statussen worden uitsluitend
            // via DefectPickupService gewijzigd
            case "AFSPRAAK_BEVESTIGD" ->
                    false;

            case "OPGEHAALD" ->
                    false;

            case "AFGEHANDELD" ->
                    false;

            default -> false;
        };
    }

    // ==========================================
    // DEFECTMELDING OPSLAAN
    // ==========================================

    public DefectReport save(DefectReport defectReport) {
        return defectReportRepository.save(defectReport);
    }

    // ==========================================
    // DEFECTMELDING VERWIJDEREN
    // ==========================================

    public void deleteById(Integer id) {
        defectReportRepository.deleteById(id);
    }
}
