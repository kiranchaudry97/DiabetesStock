package be.ehb.diabetesstock.controller;

import be.ehb.diabetesstock.dto.MaterialNeedResponse;
import be.ehb.diabetesstock.dto.StockResponse;
import be.ehb.diabetesstock.dto.StockReceiptRequest;
import be.ehb.diabetesstock.dto.StockTransferRequest;
import be.ehb.diabetesstock.dto.StockReceiptConfirmationRequest;
import be.ehb.diabetesstock.dto.InitialStockRequest;

import be.ehb.diabetesstock.entity.Stock;
import be.ehb.diabetesstock.entity.User;

import be.ehb.diabetesstock.repository.UserRepository;
import be.ehb.diabetesstock.services.StockService;

import jakarta.validation.Valid;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/stocks")
public class StockController {

    private final StockService stockService;
    private final UserRepository userRepository;

    public StockController(
            StockService stockService,
            UserRepository userRepository) {

        this.stockService = stockService;
        this.userRepository = userRepository;
    }


    // ==========================================
    // INGelogde GEBRUIKER OPHALEN
    // ==========================================

    private User getIngelogdeGebruiker(
            Authentication authentication) {

        if (authentication == null ||
                !authentication.isAuthenticated()) {

            throw new AccessDeniedException(
                    "Je bent niet ingelogd."
            );
        }

        return userRepository.findByEmail(authentication.getName())
                .orElseThrow(() ->
                        new AccessDeniedException(
                                "Gebruiker niet gevonden."
                        ));
    }


    // ==========================================
    // ROLCONTROLES
    // ==========================================

    private boolean isZorgverlener(User gebruiker) {
        return "CAREGIVER".equals(gebruiker.getRol());
    }

    private boolean isPatient(User gebruiker) {
        return "PATIENT".equals(gebruiker.getRol());
    }

    private void controleerZorgverlener(User gebruiker) {

        if (!isZorgverlener(gebruiker)) {
            throw new AccessDeniedException(
                    "Alleen zorgverleners mogen deze actie uitvoeren."
            );
        }
    }

    private User haalPatientOp(Integer patientId) {

        User patient = userRepository.findById(patientId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Patiënt niet gevonden."
                        ));

        if (!isPatient(patient)) {
            throw new AccessDeniedException(
                    "De opgegeven gebruiker is geen patiënt."
            );
        }

        return patient;
    }


    // ==========================================
    // STOCK RESPONSE
    // ==========================================

    private StockResponse maakStockResponse(Stock stock) {

        return new StockResponse(
                stock.getId(),
                stock.getAantal(),
                stock.getMaterial().getId(),
                stock.getMaterial().getNaam(),
                stock.getMaterial().getAantalPerVerpakking(),
                stock.getMaterial().getGebruiksduurDagen()
        );
    }


    // ==========================================
    // ALGEMENE VOORRAAD OPHALEN
    // GET /api/stocks/general
    // ==========================================

    @GetMapping("/general")
    public List<StockResponse> getAlgemeneVoorraad(
            Authentication authentication) {

        User gebruiker = getIngelogdeGebruiker(authentication);
        controleerZorgverlener(gebruiker);

        return stockService.findAlgemeneVoorraad()
                .stream()
                .map(this::maakStockResponse)
                .toList();
    }


    // ==========================================
    // PATIËNTVOORRAAD OPHALEN
    // GET /api/stocks/user/{userId}
    // ==========================================

    @GetMapping("/user/{userId}")
    public List<StockResponse> getStocksByUserId(
            @PathVariable Integer userId,
            Authentication authentication) {

        User gebruiker = getIngelogdeGebruiker(authentication);

        boolean eigenVoorraad =
                gebruiker.getId().equals(userId);

        boolean zorgverlener =
                isZorgverlener(gebruiker);

        if (!eigenVoorraad && !zorgverlener) {
            throw new AccessDeniedException(
                    "Je hebt geen toegang tot deze voorraad."
            );
        }

        if (zorgverlener) {
            haalPatientOp(userId);
        }

        return stockService.findByUserId(userId)
                .stream()
                .map(this::maakStockResponse)
                .toList();
    }


    // ==========================================
    // MATERIAALBEHOEFTE BEREKENEN
    // GET /api/stocks/needs/{userId}
    // ==========================================

    @GetMapping("/needs/{userId}")
    public List<MaterialNeedResponse> getMaterialNeeds(
            @PathVariable Integer userId,
            @RequestParam LocalDate afspraakDatum,
            Authentication authentication) {

        User gebruiker = getIngelogdeGebruiker(authentication);

        boolean eigenVoorraad =
                gebruiker.getId().equals(userId);

        boolean zorgverlener =
                isZorgverlener(gebruiker);

        if (!eigenVoorraad && !zorgverlener) {
            throw new AccessDeniedException(
                    "Je hebt geen toegang tot deze materiaalbehoefte."
            );
        }

        if (zorgverlener) {
            haalPatientOp(userId);
        }

        return stockService.berekenMateriaalbehoefte(
                userId,
                afspraakDatum
        );
    }


    // ==========================================
    // MATERIAAL ONTVANGEN IN ALGEMENE VOORRAAD
    // POST /api/stocks/receive
    // ==========================================

    @PostMapping("/receive")
    public StockResponse registreerOntvangst(
            @Valid @RequestBody StockReceiptRequest request,
            Authentication authentication) {

        User gebruiker = getIngelogdeGebruiker(authentication);
        controleerZorgverlener(gebruiker);

        Stock stock = stockService.registreerAlgemeneOntvangst(
                request.materialId(),
                request.aantal(),
                gebruiker.getId(),
                request.opmerking()
        );

        return maakStockResponse(stock);
    }


    // ==========================================
    // MEERDERE MATERIALEN OVERDRAGEN
    // POST /api/stocks/transfer/batch
    // ==========================================

    @PostMapping("/transfer/batch")
    public List<StockResponse> draagMeerdereMaterialenOver(
            @Valid @RequestBody StockTransferRequest request,
            Authentication authentication) {

        User gebruiker = getIngelogdeGebruiker(authentication);
        controleerZorgverlener(gebruiker);

        haalPatientOp(request.patientId());

        List<Stock> stocks =
                stockService.draagMeerdereMaterialenOver(
                        gebruiker.getId(),
                        request.patientId(),
                        request.appointmentId(),
                        request.items(),
                        request.opmerking()
                );

        return stocks.stream()
                .map(this::maakStockResponse)
                .toList();
    }


    // ==========================================
    // EERSTE VOORRAADREGISTRATIE PATIËNT
    // POST /api/stocks/initial-registration
    // ==========================================

    @PostMapping("/initial-registration")
    public List<StockResponse> registreerEersteVoorraad(
            @Valid @RequestBody InitialStockRequest request,
            Authentication authentication) {

        User gebruiker = getIngelogdeGebruiker(authentication);

        if (!isPatient(gebruiker)) {
            throw new AccessDeniedException(
                    "Alleen patiënten mogen hun eerste voorraad registreren."
            );
        }

        List<Stock> stocks = stockService.registreerEersteVoorraad(
                gebruiker.getId(),
                request.sensorAantal(),
                request.infusiesetAantal(),
                request.reservoirAantal(),
                LocalDate.now()
        );

        return stocks.stream()
                .map(this::maakStockResponse)
                .toList();
    }


    // ==========================================
    // PATIËNT BEVESTIGT MATERIAALONTVANGST
    // POST /api/stocks/patient/confirm-receipt
    // ==========================================

    @PostMapping("/patient/confirm-receipt")
    public List<StockResponse> bevestigMateriaalontvangst(
            @Valid @RequestBody StockReceiptConfirmationRequest request,
            Authentication authentication) {

        User gebruiker = getIngelogdeGebruiker(authentication);

        if (!isPatient(gebruiker)) {
            throw new AccessDeniedException(
                    "Alleen patiënten mogen hun eigen materiaalontvangst bevestigen."
            );
        }

        List<Stock> stocks =
                stockService.bevestigMateriaalontvangst(
                        gebruiker.getId(),
                        request.appointmentId(),
                        request.items(),
                        request.opmerking()
                );

        return stocks.stream()
                .map(this::maakStockResponse)
                .toList();
    }

}
