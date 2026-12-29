
package be.ehb.diabetesstock.services;

import be.ehb.diabetesstock.entity.DefectPickupOption;
import be.ehb.diabetesstock.entity.DefectReport;
import be.ehb.diabetesstock.repository.DefectPickupOptionRepository;
import be.ehb.diabetesstock.repository.DefectReportRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class DefectPickupService {

    private final DefectPickupOptionRepository pickupOptionRepository;
    private final DefectReportRepository defectReportRepository;
    private final StockService stockService;
    private final NotificationService notificationService;

    private static final String OPHAALPERIODE = "12:00–15:00";
    private static final int MAX_OPHAALDATA = 3;

    public DefectPickupService(
            DefectPickupOptionRepository pickupOptionRepository,
            DefectReportRepository defectReportRepository,
            StockService stockService,
            NotificationService notificationService) {

        this.pickupOptionRepository = pickupOptionRepository;
        this.defectReportRepository = defectReportRepository;
        this.stockService = stockService;
        this.notificationService = notificationService;
    }

    // ==========================================
    // OPHAALDATA AANBIEDEN
    // ==========================================

    @Transactional
    public List<DefectPickupOption> biedOphaaldataAan(
            Integer defectReportId,
            List<LocalDate> datums) {

        DefectReport report = haalDefectmeldingOp(defectReportId);

        if (datums == null || datums.isEmpty()) {
            throw new IllegalArgumentException(
                    "Geef minstens één ophaaldatum op."
            );
        }

        if (datums.size() > MAX_OPHAALDATA) {
            throw new IllegalArgumentException(
                    "Je kunt maximaal drie ophaaldata voorstellen."
            );
        }

        if (!"NIEUW".equals(report.getStatus())
                && !"IN_BEHANDELING".equals(report.getStatus())
                && !"WACHT_OP_PATIENT".equals(report.getStatus())) {

            throw new IllegalArgumentException(
                    "Voor deze defectmelding kunnen geen ophaaldata meer worden aangeboden."
            );
        }

        LocalDate vandaag = LocalDate.now();

        if (datums.stream().anyMatch(datum ->
                datum == null || !datum.isAfter(vandaag))) {

            throw new IllegalArgumentException(
                    "Alle ophaaldata moeten toekomstige datums zijn."
            );
        }

        if (datums.stream().distinct().count() != datums.size()) {
            throw new IllegalArgumentException(
                    "Dubbele ophaaldata zijn niet toegestaan."
            );
        }

        pickupOptionRepository.deleteByDefectReportId(defectReportId);
        pickupOptionRepository.flush();

        List<DefectPickupOption> opties = datums.stream()
                .sorted()
                .map(datum -> {
                    DefectPickupOption optie = new DefectPickupOption();
                    optie.setDefectReport(report);
                    optie.setOphaaldatum(datum);
                    return optie;
                })
                .toList();

        report.setGekozenOphaaldatum(null);
        report.setOpgehaaldOp(null);
        report.setStatus("WACHT_OP_PATIENT");

        defectReportRepository.save(report);

        pickupOptionRepository.saveAll(opties);
        pickupOptionRepository.flush();

        notificationService.maakNotificatie(
                report.getPatient(),
                "Nieuwe ophaaldata beschikbaar",
                "De zorgverlener heeft nieuwe ophaaldata voorgesteld voor je defecte sensor. Bekijk de beschikbare datums en kies een moment.",
                "DEFECTMELDING"
        );

        return pickupOptionRepository
                .findByDefectReportIdOrderByOphaaldatumAsc(defectReportId);
    }

    // ==========================================
    // BESCHIKBARE OPHAALDATA OPHALEN
    // ==========================================

    @Transactional(readOnly = true)
    public List<LocalDate> haalOphaaldataOp(Integer defectReportId) {

        haalDefectmeldingOp(defectReportId);

        return pickupOptionRepository
                .findByDefectReportIdOrderByOphaaldatumAsc(defectReportId)
                .stream()
                .map(DefectPickupOption::getOphaaldatum)
                .toList();
    }

    // ==========================================
    // PATIËNT KIEST OPHAALDATUM
    // ==========================================

    @Transactional
    public DefectReport kiesOphaaldatum(
            Integer defectReportId,
            LocalDate gekozenDatum) {

        DefectReport report = haalDefectmeldingOp(defectReportId);

        if (!"WACHT_OP_PATIENT".equals(report.getStatus())) {
            throw new IllegalArgumentException(
                    "Deze defectmelding wacht niet op een datumkeuze."
            );
        }

        if (gekozenDatum == null) {
            throw new IllegalArgumentException(
                    "Kies een geldige ophaaldatum."
            );
        }

        if (!gekozenDatum.isAfter(LocalDate.now())) {
            throw new IllegalArgumentException(
                    "De gekozen ophaaldatum moet in de toekomst liggen."
            );
        }

        boolean bestaat = pickupOptionRepository
                .existsByDefectReportIdAndOphaaldatum(
                        defectReportId,
                        gekozenDatum
                );

        if (!bestaat) {
            throw new IllegalArgumentException(
                    "Deze datum werd niet aangeboden door de zorgverlener."
            );
        }

        report.setGekozenOphaaldatum(gekozenDatum);
        report.setStatus("AFSPRAAK_BEVESTIGD");

        DefectReport saved = defectReportRepository.save(report);

        notificationService.maakNotificatie(
                report.getPatient(),
                "Ophaalafspraak bevestigd",
                "Je ophaalafspraak voor je vervangende sensor is bevestigd op "
                        + gekozenDatum
                        + ". De ophaalperiode is "
                        + OPHAALPERIODE
                        + ".",
                "DEFECTMELDING"
        );

        return saved;
    }

    // ==========================================
    // LOSSE VERVANGSENSOR EFFECTIEF MEEGEVEN
    // ==========================================

    @Transactional
    public DefectReport registreerOphaling(
            Integer defectReportId,
            Integer zorgverlenerId) {

        DefectReport report = haalDefectmeldingOp(defectReportId);

        if (!"AFSPRAAK_BEVESTIGD".equals(report.getStatus())) {
            throw new IllegalArgumentException(
                    "Er moet eerst een ophaalafspraak bevestigd zijn."
            );
        }

        if (report.getGekozenOphaaldatum() == null) {
            throw new IllegalArgumentException(
                    "Er is geen ophaaldatum bevestigd."
            );
        }

        // Eerst de losse sensor overdragen.
        // Bij een fout wordt ook de statuswijziging teruggedraaid.
        stockService.draagVervangSensorOver(
                zorgverlenerId,
                report.getPatient().getId(),
                defectReportId
        );

        report.setOpgehaaldOp(LocalDateTime.now());
        report.setStatus("OPGEHAALD");

        DefectReport saved = defectReportRepository.save(report);

        notificationService.maakNotificatie(
                report.getPatient(),
                "Vervangende sensor opgehaald",
                "De overdracht van je vervangende sensor is geregistreerd door de zorgverlener.",
                "DEFECTMELDING"
        );

        return saved;
    }

    // ==========================================
    // DEFECTMELDING AFRONDEN
    // ==========================================

    @Transactional
    public DefectReport rondMeldingAf(Integer defectReportId) {

        DefectReport report = haalDefectmeldingOp(defectReportId);

        if (!"OPGEHAALD".equals(report.getStatus())) {
            throw new IllegalArgumentException(
                    "De sensor moet eerst effectief opgehaald zijn."
            );
        }

        report.setStatus("AFGEHANDELD");

        DefectReport saved = defectReportRepository.save(report);

        notificationService.maakNotificatie(
                report.getPatient(),
                "Defectmelding afgehandeld",
                "Je defectmelding is succesvol afgehandeld.",
                "DEFECTMELDING"
        );

        return saved;
    }

    // ==========================================
    // DEFECTMELDING OPHALEN
    // ==========================================

    private DefectReport haalDefectmeldingOp(Integer id) {

        return defectReportRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Defectmelding niet gevonden."
                ));
    }

    // ==========================================
    // VASTE OPHAALPERIODE OPHALEN
    // ==========================================

    public String getOphaalperiode() {
        return OPHAALPERIODE;
    }
}
