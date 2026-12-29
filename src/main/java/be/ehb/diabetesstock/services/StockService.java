package be.ehb.diabetesstock.services;

import be.ehb.diabetesstock.dto.MaterialNeedResponse;
import be.ehb.diabetesstock.dto.StockReceiptItemRequest;
import be.ehb.diabetesstock.dto.StockTransferItemRequest;

import be.ehb.diabetesstock.entity.Appointment;
import be.ehb.diabetesstock.entity.Material;
import be.ehb.diabetesstock.entity.Stock;
import be.ehb.diabetesstock.entity.StockMovement;
import be.ehb.diabetesstock.entity.User;

import be.ehb.diabetesstock.repository.AppointmentRepository;
import be.ehb.diabetesstock.repository.MaterialRepository;
import be.ehb.diabetesstock.repository.StockRepository;
import be.ehb.diabetesstock.repository.UserRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

@Service
public class StockService {

    private static final Integer SENSOR_ID = 1;
    private static final Integer INFUSIESET_ID = 2;
    private static final Integer RESERVOIR_ID = 3;
    private static final Integer LOOSE_SENSOR_ID = 4;

    private final StockRepository stockRepository;
    private final UserRepository userRepository;
    private final MaterialRepository materialRepository;
    private final StockMovementService stockMovementService;
    private final AppointmentRepository appointmentRepository;

    public StockService(
            StockRepository stockRepository,
            UserRepository userRepository,
            MaterialRepository materialRepository,
            StockMovementService stockMovementService,
            AppointmentRepository appointmentRepository) {

        this.stockRepository = stockRepository;
        this.userRepository = userRepository;
        this.materialRepository = materialRepository;
        this.stockMovementService = stockMovementService;
        this.appointmentRepository = appointmentRepository;
    }

    // ==========================================
    // VOORRAAD OPHALEN
    // ==========================================

    public List<Stock> findAll() {
        return stockRepository.findAll();
    }

    public Optional<Stock> findById(Integer id) {
        return stockRepository.findById(id);
    }

    public List<Stock> findByUserId(Integer userId) {
        return stockRepository.findByUserId(userId);
    }

    public Optional<Stock> findByUserIdAndMaterialId(
            Integer userId,
            Integer materialId) {

        return stockRepository.findByUserIdAndMaterialId(
                userId,
                materialId
        );
    }

    public boolean existsByUserIdAndMaterialId(
            Integer userId,
            Integer materialId) {

        return stockRepository.existsByUserIdAndMaterialId(
                userId,
                materialId
        );
    }

    public List<Stock> findAlgemeneVoorraad() {
        return stockRepository.findByUserIsNull();
    }

    public Optional<Stock> findAlgemeneVoorraadPerMateriaal(
            Integer materialId) {

        return stockRepository.findByUserIsNullAndMaterialId(materialId);
    }

    public Stock save(Stock stock) {
        return stockRepository.save(stock);
    }

    public void deleteById(Integer id) {
        stockRepository.deleteById(id);
    }

    // ==========================================
    // HULPMETHODES VOOR CONTROLE
    // ==========================================

    private User haalGebruikerOp(Integer userId) {

        return userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Gebruiker niet gevonden."
                ));
    }

    private Material haalMateriaalOp(Integer materialId) {

        return materialRepository.findById(materialId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Materiaal niet gevonden."
                ));
    }

    private void controleerZorgverlener(User user) {

        if (!"CAREGIVER".equals(user.getRol())) {
            throw new IllegalArgumentException(
                    "Alleen een zorgverlener mag deze actie uitvoeren."
            );
        }
    }

    private void controleerPatient(User user) {

        if (!"PATIENT".equals(user.getRol())) {
            throw new IllegalArgumentException(
                    "De geselecteerde gebruiker is geen patiënt."
            );
        }
    }

    private void controleerAantal(Integer aantal) {

        if (aantal == null || aantal <= 0) {
            throw new IllegalArgumentException(
                    "Het aantal moet groter zijn dan nul."
            );
        }
    }

    // Beide bestaande benamingen verwijzen naar een materiaalafspraak.
    private boolean isMateriaalAfspraak(String type) {

        return "MATERIAAL".equals(type)
                || "MATERIAALOPHALING".equals(type);
    }

    private Optional<Appointment> zoekMateriaalAfspraak(
            Integer userId,
            String status,
            LocalDate datum) {

        Optional<Appointment> afspraak =
                appointmentRepository.findFirstByUserIdAndStatusAndTypeAndDatum(
                        userId,
                        status,
                        "MATERIAAL",
                        datum
                );

        if (afspraak.isPresent()) {
            return afspraak;
        }

        return appointmentRepository.findFirstByUserIdAndStatusAndTypeAndDatum(
                userId,
                status,
                "MATERIAALOPHALING",
                datum
        );
    }

    // ==========================================
    // MATERIAAL ONTVANGEN IN GEDEELDE VOORRAAD
    // ==========================================

    @Transactional
    public Stock registreerAlgemeneOntvangst(
            Integer materialId,
            Integer aantal,
            Integer uitgevoerdDoorUserId,
            String opmerking) {

        controleerAantal(aantal);

        User uitvoerder = haalGebruikerOp(uitgevoerdDoorUserId);
        controleerZorgverlener(uitvoerder);

        Material material = haalMateriaalOp(materialId);

        Stock stock = stockRepository
                .findGeneralStockForUpdate(materialId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Geen algemene voorraad gevonden voor dit materiaal."
                ));

        stock.setAantal(stock.getAantal() + aantal);

        Stock opgeslagenStock = stockRepository.save(stock);

        registreerVoorraadbeweging(
                material,
                "ONTVANGST",
                aantal,
                uitvoerder,
                null,
                null,
                opmerking
        );

        return opgeslagenStock;
    }

    // ==========================================
    // ÉÉN MATERIAAL OVERDRAGEN NAAR EEN PATIËNT
    // ==========================================

    @Transactional
    public Stock draagMateriaalOver(
            Integer zorgverlenerId,
            Integer patientId,
            Integer materialId,
            Integer aantal,
            String opmerking) {

        controleerAantal(aantal);

        User zorgverlener = haalGebruikerOp(zorgverlenerId);
        controleerZorgverlener(zorgverlener);

        User patient = haalGebruikerOp(patientId);
        controleerPatient(patient);

        Material material = haalMateriaalOp(materialId);

        Stock algemeneVoorraad = stockRepository
                .findGeneralStockForUpdate(materialId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Geen algemene voorraad gevonden voor dit materiaal."
                ));

        if (algemeneVoorraad.getAantal() < aantal) {
            throw new IllegalArgumentException(
                    "Onvoldoende voorraad in de algemene voorraad."
            );
        }

        Stock patientVoorraad = stockRepository
                .findPatientStockForUpdate(patientId, materialId)
                .orElseGet(() -> {
                    Stock nieuweStock = new Stock();
                    nieuweStock.setUser(patient);
                    nieuweStock.setMaterial(material);
                    nieuweStock.setAantal(0);
                    return nieuweStock;
                });

        algemeneVoorraad.setAantal(
                algemeneVoorraad.getAantal() - aantal
        );

        patientVoorraad.setAantal(
                patientVoorraad.getAantal() + aantal
        );

        stockRepository.save(algemeneVoorraad);

        Stock opgeslagenPatientVoorraad =
                stockRepository.save(patientVoorraad);

        registreerVoorraadbeweging(
                material,
                "OVERDRACHT",
                aantal,
                zorgverlener,
                null,
                patient,
                opmerking
        );

        return opgeslagenPatientVoorraad;
    }

    // ==========================================
    // ÉÉN LOSSE VERVANGSENSOR OVERDRAGEN BIJ DEFECTMELDING
    // ==========================================

    @Transactional
    public Stock draagVervangSensorOver(
            Integer zorgverlenerId,
            Integer patientId,
            Integer defectReportId) {

        if (defectReportId == null) {
            throw new IllegalArgumentException(
                    "De defectmelding ontbreekt."
            );
        }

        return draagMateriaalOver(
                zorgverlenerId,
                patientId,
                LOOSE_SENSOR_ID,
                1,
                "Vervangsensor voor defectmelding #" + defectReportId
        );
    }

    // ==========================================
    // MEERDERE MATERIALEN OVERDRAGEN
    // MET AFSPRAAKVERWERKING
    // ==========================================

    @Transactional
    public List<Stock> draagMeerdereMaterialenOver(
            Integer zorgverlenerId,
            Integer patientId,
            Integer appointmentId,
            List<StockTransferItemRequest> items,
            String opmerking) {

        if (items == null || items.isEmpty()) {
            throw new IllegalArgumentException(
                    "Selecteer minstens één materiaal."
            );
        }

        User zorgverlener = haalGebruikerOp(zorgverlenerId);
        controleerZorgverlener(zorgverlener);

        User patient = haalGebruikerOp(patientId);
        controleerPatient(patient);

        // Afspraak ophalen en vergrendelen om dubbele verwerking te voorkomen.
        Appointment afspraak = appointmentRepository
                .findByIdForUpdate(appointmentId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "De gekozen materiaalafspraak werd niet gevonden."
                ));

        if (afspraak.getUser() == null ||
                !afspraak.getUser().getId().equals(patientId)) {

            throw new IllegalArgumentException(
                    "Deze afspraak hoort niet bij deze patiënt."
            );
        }

        if (!isMateriaalAfspraak(afspraak.getType())) {
            throw new IllegalArgumentException(
                    "Dit is geen gewone materiaalafhaling."
            );
        }

        if (!"GEPLAND".equals(afspraak.getStatus()) &&
                !"GEDEELTELIJK_OVERGEDRAGEN".equals(afspraak.getStatus())) {

            throw new IllegalArgumentException(
                    "Deze materiaalafspraak is al verwerkt of geannuleerd."
            );
        }

        // Bepaal de tekorten vóór de overdracht.
        List<MaterialNeedResponse> behoeften =
                berekenMateriaalbehoefte(patientId, afspraak.getDatum());

        Set<Integer> verwerkteMaterialen = new HashSet<>();

        // Eerst alle regels valideren, zodat ongeldige invoer niets wijzigt.
        for (StockTransferItemRequest item : items) {

            if (item == null || item.materialId() == null) {
                throw new IllegalArgumentException(
                        "Een materiaal-ID ontbreekt."
                );
            }

            controleerAantal(item.aantal());

            if (!List.of(
                    SENSOR_ID,
                    INFUSIESET_ID,
                    RESERVOIR_ID
            ).contains(item.materialId())) {

                throw new IllegalArgumentException(
                        "Ongeldig materiaal geselecteerd."
                );
            }

            if (!verwerkteMaterialen.add(item.materialId())) {
                throw new IllegalArgumentException(
                        "Hetzelfde materiaal mag niet meerdere keren geselecteerd worden."
                );
            }

            MaterialNeedResponse behoefte = behoeften.stream()
                    .filter(b -> b.materialId().equals(item.materialId()))
                    .findFirst()
                    .orElseThrow(() -> new IllegalArgumentException(
                            "De materiaalbehoefte werd niet gevonden."
                    ));

            if (behoefte.benodigd() == null || behoefte.benodigd() <= 0) {
                throw new IllegalArgumentException(
                        "Er is geen automatisch berekende materiaalbehoefte voor "
                                + behoefte.materialNaam() + "."
                );
            }

            if (!item.aantal().equals(behoefte.benodigd())) {
                throw new IllegalArgumentException(
                        "Het aantal komt niet overeen met de automatisch berekende behoefte voor "
                                + behoefte.materialNaam() + "."
                );
            }
        }

        List<Stock> resultaten = new ArrayList<>();

        // Alle voorraadwijzigingen en bewegingen vallen binnen dezelfde transactie.
        for (StockTransferItemRequest item : items) {

            Material material = haalMateriaalOp(item.materialId());

            Stock algemeneVoorraad = stockRepository
                    .findGeneralStockForUpdate(item.materialId())
                    .orElseThrow(() -> new IllegalArgumentException(
                            "Geen algemene voorraad gevonden voor "
                                    + material.getNaam() + "."
                    ));

            if (algemeneVoorraad.getAantal() < item.aantal()) {
                throw new IllegalArgumentException(
                        "Onvoldoende voorraad voor "
                                + material.getNaam()
                                + ". Beschikbaar: "
                                + algemeneVoorraad.getAantal()
                                + " stuks."
                );
            }

            Stock patientVoorraad = stockRepository
                    .findPatientStockForUpdate(patientId, item.materialId())
                    .orElseGet(() -> {
                        Stock nieuweStock = new Stock();
                        nieuweStock.setUser(patient);
                        nieuweStock.setMaterial(material);
                        nieuweStock.setAantal(0);
                        return nieuweStock;
                    });

            algemeneVoorraad.setAantal(
                    algemeneVoorraad.getAantal() - item.aantal()
            );

            patientVoorraad.setAantal(
                    patientVoorraad.getAantal() + item.aantal()
            );

            stockRepository.save(algemeneVoorraad);

            Stock opgeslagenPatientVoorraad =
                    stockRepository.save(patientVoorraad);

            registreerVoorraadbeweging(
                    material,
                    "OVERDRACHT",
                    item.aantal(),
                    zorgverlener,
                    null,
                    patient,
                    opmerking
            );

            resultaten.add(opgeslagenPatientVoorraad);
        }

        // Herbereken na de overdracht.
        List<MaterialNeedResponse> resterendeBehoefte =
                berekenMateriaalbehoefte(patientId, afspraak.getDatum());

        boolean allesOvergedragen = resterendeBehoefte.stream()
                .allMatch(behoefte -> behoefte.tekort() != null
                        && behoefte.tekort() <= 0);

        if (allesOvergedragen) {
            afspraak.setStatus("OPGEHAALD");
        } else {
            afspraak.setStatus("GEDEELTELIJK_OVERGEDRAGEN");
        }

        appointmentRepository.save(afspraak);

        return resultaten;
    }

    // ==========================================
    // PATIËNT BEVESTIGT MATERIAALONTVANGST
    // ==========================================

    @Transactional
    public List<Stock> bevestigMateriaalontvangst(
            Integer patientId,
            Integer appointmentId,
            List<StockReceiptItemRequest> items,
            String opmerking) {

        User patient = haalGebruikerOp(patientId);
        controleerPatient(patient);

        // Een lege lijst is toegestaan wanneer er geen materiaaltekort is.
        if (items == null) {
            throw new IllegalArgumentException(
                    "De materiaalgegevens ontbreken."
            );
        }

        // Afspraak ophalen en vergrendelen om dubbele verwerking te voorkomen.
        Appointment afspraak = appointmentRepository
                .findByIdForUpdate(appointmentId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "De gekozen afspraak werd niet gevonden."
                ));

        if (afspraak.getUser() == null ||
                !afspraak.getUser().getId().equals(patientId)) {

            throw new IllegalArgumentException(
                    "Deze afspraak hoort niet bij deze patiënt."
            );
        }

        if (!isMateriaalAfspraak(afspraak.getType())) {
            throw new IllegalArgumentException(
                    "Dit is geen gewone materiaalafhaling."
            );
        }

        if (!"GEPLAND".equals(afspraak.getStatus())) {
            throw new IllegalArgumentException(
                    "Deze afspraak is al verwerkt of geannuleerd."
            );
        }

        // Bereken hoeveel materiaal de patiënt moet ontvangen.
        List<MaterialNeedResponse> behoeften =
                berekenMateriaalbehoefte(patientId, afspraak.getDatum());

        Set<Integer> vereisteMaterialen = new HashSet<>();
        Set<Integer> ontvangenMaterialen = new HashSet<>();

        for (MaterialNeedResponse behoefte : behoeften) {

            if (behoefte.tekort() != null && behoefte.tekort() > 0) {
                vereisteMaterialen.add(behoefte.materialId());
            }
        }

        // Eerst alle ontvangen materiaalregels controleren.
        for (StockReceiptItemRequest item : items) {

            if (item == null ||
                    item.materialId() == null ||
                    !List.of(
                            SENSOR_ID,
                            INFUSIESET_ID,
                            RESERVOIR_ID
                    ).contains(item.materialId())) {

                throw new IllegalArgumentException(
                        "Ongeldig materiaal geselecteerd."
                );
            }

            controleerAantal(item.aantal());

            if (!ontvangenMaterialen.add(item.materialId())) {
                throw new IllegalArgumentException(
                        "Hetzelfde materiaal mag niet meerdere keren voorkomen."
                );
            }

            MaterialNeedResponse behoefte = behoeften.stream()
                    .filter(b -> b.materialId().equals(item.materialId()))
                    .findFirst()
                    .orElseThrow(() -> new IllegalArgumentException(
                            "De materiaalbehoefte werd niet gevonden."
                    ));

            if (behoefte.tekort() == null ||
                    !item.aantal().equals(behoefte.tekort())) {

                throw new IllegalArgumentException(
                        "Het ontvangen aantal voor "
                                + behoefte.materialNaam()
                                + " moet overeenkomen met het berekende tekort."
                );
            }
        }

        // Alle materialen met een tekort moeten verwerkt zijn.
        // Als er geen tekorten zijn, zijn beide sets leeg.
        if (!ontvangenMaterialen.equals(vereisteMaterialen)) {
            throw new IllegalArgumentException(
                    "De volledige berekende materiaalontvangst moet verwerkt worden."
            );
        }

        // Pas de patiëntvoorraad pas aan nadat alle controles geslaagd zijn.
        List<Stock> resultaten = new ArrayList<>();

        for (StockReceiptItemRequest item : items) {

            Material material = haalMateriaalOp(item.materialId());

            Stock patientStock = stockRepository
                    .findPatientStockForUpdate(
                            patientId,
                            item.materialId()
                    )
                    .orElseGet(() -> {
                        Stock nieuweStock = new Stock();
                        nieuweStock.setUser(patient);
                        nieuweStock.setMaterial(material);
                        nieuweStock.setAantal(0);
                        return nieuweStock;
                    });

            patientStock.setAantal(
                    patientStock.getAantal() + item.aantal()
            );

            Stock opgeslagenStock =
                    stockRepository.save(patientStock);

            registreerVoorraadbeweging(
                    material,
                    "ONTVANGST",
                    item.aantal(),
                    patient,
                    null,
                    patient,
                    opmerking,
                    LocalDate.now()
            );

            resultaten.add(opgeslagenStock);
        }

        // Ook wanneer er geen tekorten waren, wordt de afspraak afgerond.
        afspraak.setStatus("OPGEHAALD");
        appointmentRepository.save(afspraak);

        return resultaten;
    }

    // ==========================================
    // VOORRAADBEWEGING REGISTREREN
    // ==========================================

    private void registreerVoorraadbeweging(
            Material material,
            String type,
            Integer aantal,
            User uitvoerder,
            User vanUser,
            User naarUser,
            String opmerking) {

        StockMovement movement = new StockMovement();

        movement.setMaterial(material);
        movement.setType(type);
        movement.setAantal(aantal);
        movement.setDatum(LocalDateTime.now());
        movement.setUitgevoerdDoor(uitvoerder);
        movement.setVanUser(vanUser);
        movement.setNaarUser(naarUser);
        movement.setOpmerking(opmerking);

        stockMovementService.save(movement);
    }

    // Overloaded versie voor een gekozen gebruiksdatum.
    private void registreerVoorraadbeweging(
            Material material,
            String type,
            Integer aantal,
            User uitvoerder,
            User vanUser,
            User naarUser,
            String opmerking,
            LocalDate gebruiksdatum) {

        StockMovement movement = new StockMovement();

        movement.setMaterial(material);
        movement.setType(type);
        movement.setAantal(aantal);
        movement.setDatum(gebruiksdatum.atStartOfDay());
        movement.setUitgevoerdDoor(uitvoerder);
        movement.setVanUser(vanUser);
        movement.setNaarUser(naarUser);
        movement.setOpmerking(opmerking);

        stockMovementService.save(movement);
    }

    // ==========================================
    // MATERIAALBEHOEFTE BEREKENEN
    // ==========================================

    public List<MaterialNeedResponse> berekenMateriaalbehoefte(
            Integer userId,
            LocalDate afspraakDatum) {

        User patient = haalGebruikerOp(userId);
        controleerPatient(patient);

        // Een afspraak mag ook na de geplande datum verwerkt worden.
        if (afspraakDatum == null) {
            throw new IllegalArgumentException(
                    "De datum van de materiaalafspraak ontbreekt."
            );
        }

        // De geplande of gedeeltelijk overgedragen materiaalafspraak ophalen.
        Optional<Appointment> gekozenAfspraakOpt =
                zoekMateriaalAfspraak(userId, "GEPLAND", afspraakDatum);

        if (gekozenAfspraakOpt.isEmpty()) {
            gekozenAfspraakOpt = zoekMateriaalAfspraak(
                    userId,
                    "GEDEELTELIJK_OVERGEDRAGEN",
                    afspraakDatum
            );
        }

        Appointment gekozenAfspraak = gekozenAfspraakOpt
                .orElseThrow(() -> new IllegalArgumentException(
                        "De geselecteerde materiaalafhaling werd niet gevonden."
                ));

        // Alleen een effectief opgehaalde afspraak telt als vorige afhaling.
        List<Appointment> opgehaaldeAfspraken =
                appointmentRepository.findByUserIdAndStatus(
                        userId,
                        "OPGEHAALD"
                );

        Optional<Appointment> vorigeAfspraak =
                opgehaaldeAfspraken.stream()
                        .filter(a -> isMateriaalAfspraak(a.getType()))
                        .filter(a -> a.getDatum().isBefore(
                                gekozenAfspraak.getDatum()
                        ))
                        .max((a1, a2) ->
                                a1.getDatum().compareTo(a2.getDatum())
                        );

        // Beginvoorraadbewegingen ophalen voor de startdatum van de eerste periode.
        List<StockMovement> voorraadBewegingen =
                stockMovementService.findByNaarUserId(userId);

        // Eerste periode begint bij de eerste voorraadregistratie.
        // Volgende periodes beginnen bij de laatste effectieve afhaling.
        Optional<LocalDate> eersteRegistratieDatum =
                voorraadBewegingen.stream()
                        .filter(m -> "BEGINVOORRAAD".equals(m.getType()))
                        .filter(m -> m.getDatum() != null)
                        .map(m -> m.getDatum().toLocalDate())
                        .min(LocalDate::compareTo);

        LocalDate periodeStart = vorigeAfspraak
                .map(Appointment::getDatum)
                .orElseGet(() -> eersteRegistratieDatum.orElse(LocalDate.now()));

        LocalDate periodeEinde = gekozenAfspraak.getDatum();

        long dagenInPeriode = ChronoUnit.DAYS.between(
                periodeStart,
                periodeEinde
        );

        if (dagenInPeriode < 0) {
            throw new IllegalArgumentException(
                    "De periode voor de materiaalberekening is ongeldig."
            );
        }

        // Ook bij een materiaalafspraak vandaag rekenen we minimaal één dag.
        dagenInPeriode = Math.max(1, dagenInPeriode);

        List<MaterialNeedResponse> resultaten = new ArrayList<>();
        List<Material> materialen = materialRepository.findAll();

        // Beginvoorraadbewegingen worden ook gebruikt voor de oorspronkelijke geldigheidsdatum.

        for (Material material : materialen) {

            if (!List.of(
                    SENSOR_ID,
                    INFUSIESET_ID,
                    RESERVOIR_ID
            ).contains(material.getId())) {

                continue;
            }

            int huidigeVoorraad = stockRepository
                    .findByUserIdAndMaterialId(userId, material.getId())
                    .map(Stock::getAantal)
                    .orElse(0);

            Integer gebruiksduur = material.getGebruiksduurDagen();
            int benodigd = 0;

            if (gebruiksduur != null && gebruiksduur > 0) {
                benodigd = (int) Math.ceil(
                        (double) dagenInPeriode / gebruiksduur
                );
            }

            // Het tekort is het verschil tussen behoefte en actuele voorraad.
            Integer voorraadVoorPeriode = huidigeVoorraad;
            Integer tekort = Math.max(0, benodigd - huidigeVoorraad);

            Integer aantalPerVerpakking =
                    material.getAantalPerVerpakking();

            int verpakkingenBenodigd = 0;
            Integer verpakkingenTekort = 0;

            if (aantalPerVerpakking != null && aantalPerVerpakking > 0) {

                verpakkingenBenodigd = (int) Math.ceil(
                        (double) benodigd / aantalPerVerpakking
                );

                verpakkingenTekort = (int) Math.ceil(
                        (double) tekort / aantalPerVerpakking
                );
            }

            LocalDate geldigheidsdatum = null;

            Optional<StockMovement> beginVoorraad =
                    voorraadBewegingen.stream()
                            .filter(m -> "BEGINVOORRAAD".equals(m.getType()))
                            .filter(m -> m.getMaterial() != null
                                    && material.getId().equals(
                                    m.getMaterial().getId()
                            ))
                            .min((m1, m2) ->
                                    m1.getDatum().compareTo(m2.getDatum())
                            );

            if (beginVoorraad.isPresent()
                    && gebruiksduur != null
                    && gebruiksduur > 0) {

                StockMovement registratie = beginVoorraad.get();

                if (registratie.getAantal() != null
                        && registratie.getAantal() > 0) {

                    long totaleDagen =
                            (long) registratie.getAantal() * gebruiksduur;

                    geldigheidsdatum = registratie.getDatum()
                            .toLocalDate()
                            .plusDays(totaleDagen - 1);
                }
            }

            resultaten.add(new MaterialNeedResponse(
                    material.getId(),
                    material.getNaam(),
                    voorraadVoorPeriode,
                    benodigd,
                    tekort,
                    aantalPerVerpakking,
                    verpakkingenBenodigd,
                    verpakkingenTekort,
                    periodeStart,
                    periodeEinde,
                    geldigheidsdatum
            ));
        }

        return resultaten;
    }

    // ==========================================
    // EENMALIGE EERSTE PATIËNTVOORRAAD REGISTREREN
    // ==========================================

    @Transactional
    public List<Stock> registreerEersteVoorraad(
            Integer patientId,
            Integer sensorAantal,
            Integer infusiesetAantal,
            Integer reservoirAantal,
            LocalDate registratieDatum) {

        User patient = haalGebruikerOp(patientId);
        controleerPatient(patient);

        if (registratieDatum == null ||
                registratieDatum.isAfter(LocalDate.now())) {

            throw new IllegalArgumentException(
                    "De registratiedatum is ongeldig."
            );
        }

        // Nul is toegestaan, negatieve aantallen niet.
        if (sensorAantal == null || sensorAantal < 0 ||
                infusiesetAantal == null || infusiesetAantal < 0 ||
                reservoirAantal == null || reservoirAantal < 0) {

            throw new IllegalArgumentException(
                    "De aantallen mogen niet negatief zijn."
            );
        }

        // Controleren of er al een beginvoorraad bestaat.
        if (stockRepository.existsByUserIdAndMaterialId(
                patientId, SENSOR_ID) ||
                stockRepository.existsByUserIdAndMaterialId(
                        patientId, INFUSIESET_ID) ||
                stockRepository.existsByUserIdAndMaterialId(
                        patientId, RESERVOIR_ID)) {

            throw new IllegalArgumentException(
                    "De eerste voorraadregistratie is al uitgevoerd."
            );
        }

        List<Stock> geregistreerdeVoorraden = new ArrayList<>();

        registreerBeginmateriaal(
                patient,
                SENSOR_ID,
                sensorAantal,
                registratieDatum,
                geregistreerdeVoorraden
        );

        registreerBeginmateriaal(
                patient,
                INFUSIESET_ID,
                infusiesetAantal,
                registratieDatum,
                geregistreerdeVoorraden
        );

        registreerBeginmateriaal(
                patient,
                RESERVOIR_ID,
                reservoirAantal,
                registratieDatum,
                geregistreerdeVoorraden
        );

        // Eerste materiaalafspraak automatisch plannen.
        maakEersteMateriaalafspraak(
                patient,
                sensorAantal,
                infusiesetAantal,
                reservoirAantal,
                registratieDatum
        );

        return geregistreerdeVoorraden;
    }

    // ==========================================
    // EERSTE MATERIAALAFSPRAAK AUTOMATISCH MAKEN
    // ==========================================

    private void maakEersteMateriaalafspraak(
            User patient,
            Integer sensorAantal,
            Integer infusiesetAantal,
            Integer reservoirAantal,
            LocalDate registratieDatum) {

        boolean bestaatAlEenGeplandeOphaling = appointmentRepository
                .findByUserIdAndStatus(patient.getId(), "GEPLAND")
                .stream()
                .anyMatch(afspraak ->
                        isMateriaalAfspraak(afspraak.getType())
                                && !afspraak.getDatum().isBefore(registratieDatum)
                );

        if (bestaatAlEenGeplandeOphaling) {
            return;
        }

        int sensorDagen = berekenDekkingInDagen(
                SENSOR_ID,
                sensorAantal
        );

        int infusiesetDagen = berekenDekkingInDagen(
                INFUSIESET_ID,
                infusiesetAantal
        );

        int reservoirDagen = berekenDekkingInDagen(
                RESERVOIR_ID,
                reservoirAantal
        );

        int kleinsteDekking = Math.min(
                sensorDagen,
                Math.min(infusiesetDagen, reservoirDagen)
        );

        LocalDate afspraakDatum = registratieDatum.plusDays(
                Math.max(1, kleinsteDekking)
        );

        Appointment afspraak = new Appointment();

        afspraak.setUser(patient);
        afspraak.setType("MATERIAALOPHALING");
        afspraak.setDatum(afspraakDatum);
        afspraak.setStatus("GEPLAND");
        afspraak.setOpmerking(
                "Automatisch gepland op basis van de eerste voorraadregistratie."
        );

        appointmentRepository.save(afspraak);
    }

    // ==========================================
    // MATERIAALDEKKING BEREKENEN
    // ==========================================

    private int berekenDekkingInDagen(
            Integer materialId,
            Integer aantal) {

        Material material = haalMateriaalOp(materialId);

        Integer gebruiksduur = material.getGebruiksduurDagen();

        if (aantal == null || aantal <= 0 ||
                gebruiksduur == null || gebruiksduur <= 0) {

            return 0;
        }

        return Math.multiplyExact(aantal, gebruiksduur);
    }

    // ==========================================
    // BEGINMATERIAAL REGISTREREN
    // ==========================================

    private void registreerBeginmateriaal(
            User patient,
            Integer materialId,
            Integer aantal,
            LocalDate registratieDatum,
            List<Stock> geregistreerdeVoorraden) {

        Material material = haalMateriaalOp(materialId);

        Stock stock = new Stock();

        stock.setUser(patient);
        stock.setMaterial(material);
        stock.setAantal(aantal);

        Stock opgeslagenStock = stockRepository.save(stock);

        registreerVoorraadbeweging(
                material,
                "BEGINVOORRAAD",
                aantal,
                patient,
                null,
                patient,
                "Eerste voorraadregistratie",
                registratieDatum
        );

        geregistreerdeVoorraden.add(opgeslagenStock);
    }
}

