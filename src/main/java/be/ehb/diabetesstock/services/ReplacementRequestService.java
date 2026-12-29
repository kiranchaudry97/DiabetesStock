
package be.ehb.diabetesstock.services;

import be.ehb.diabetesstock.entity.ReplacementRequest;
import be.ehb.diabetesstock.repository.ReplacementRequestRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;

@Service
public class ReplacementRequestService {

    private final ReplacementRequestRepository replacementRequestRepository;

    // Toegestane statussen
    private static final Set<String> TOEGESTANE_STATUSSEN = Set.of(
            "NIEUW",
            "IN_BEHANDELING",
            "KLAAR_OM_OP_TE_HALEN",
            "AFGEHAALD",
            "GEWEIGERD"
    );

    public ReplacementRequestService(
            ReplacementRequestRepository replacementRequestRepository) {

        this.replacementRequestRepository = replacementRequestRepository;
    }

    // ==========================================
    // ALLE VERVANGINGSAANVRAGEN OPHALEN
    // ==========================================

    public List<ReplacementRequest> findAll() {
        return replacementRequestRepository.findAll();
    }

    // ==========================================
    // VERVANGINGSAANVRAAG OP ID OPHALEN
    // ==========================================

    public Optional<ReplacementRequest> findById(Integer id) {
        return replacementRequestRepository.findById(id);
    }

    // ==========================================
    // VERVANGINGSAANVRAGEN VAN EEN PATIËNT
    // OPHALEN
    // ==========================================

    public List<ReplacementRequest> findByPatientId(Integer patientId) {

        return replacementRequestRepository
                .findByDefectReportPatientId(patientId);
    }

    // ==========================================
    // VERVANGINGSAANVRAGEN VAN EEN ZORGVERLENER
    // OPHALEN
    // ==========================================

    public List<ReplacementRequest> findByBehandelaarId(
            Integer behandelaarId) {

        return replacementRequestRepository
                .findByBehandelaarId(behandelaarId);
    }

    // ==========================================
    // VERVANGINGSAANVRAGEN OP STATUS OPHALEN
    // ==========================================

    public List<ReplacementRequest> findByStatus(String status) {

        return replacementRequestRepository.findByStatus(status);
    }

    // ==========================================
    // VERVANGINGSAANVRAGEN VAN EEN DEFECTMELDING
    // OPHALEN
    // ==========================================

    public List<ReplacementRequest> findByDefectReportId(
            Integer defectReportId) {

        return replacementRequestRepository
                .findByDefectReportId(defectReportId);
    }

    // ==========================================
    // VERVANGINGSAANVRAAG OPSLAAN
    // ==========================================

    @Transactional
    public ReplacementRequest save(
            ReplacementRequest replacementRequest) {

        return replacementRequestRepository.save(replacementRequest);
    }

    // ==========================================
    // VERVANGINGSAANVRAAG VERWIJDEREN
    // ==========================================

    @Transactional
    public void deleteById(Integer id) {

        replacementRequestRepository.deleteById(id);
    }

    // ==========================================
    // STATUS VAN VERVANGINGSAANVRAAG WIJZIGEN
    // ==========================================

    @Transactional
    public ReplacementRequest wijzigStatus(
            Integer requestId,
            String nieuweStatus) {

        // Controleren of de status ingevuld is
        if (nieuweStatus == null || nieuweStatus.isBlank()) {

            throw new IllegalArgumentException(
                    "De status mag niet leeg zijn."
            );
        }

        // Status normaliseren
        String status = nieuweStatus
                .trim()
                .toUpperCase(Locale.ROOT);

        // Controleren of de status toegestaan is
        if (!TOEGESTANE_STATUSSEN.contains(status)) {

            throw new IllegalArgumentException(
                    "Ongeldige status voor de vervangingsaanvraag. "
                            + "Toegestane statussen: "
                            + TOEGESTANE_STATUSSEN
            );
        }

        // Vervangingsaanvraag ophalen
        // HTTP 404 wanneer de aanvraag niet bestaat
        ReplacementRequest request =
                replacementRequestRepository.findById(requestId)
                        .orElseThrow(() ->
                                new ResponseStatusException(
                                        HttpStatus.NOT_FOUND,
                                        "Vervangingsaanvraag niet gevonden."
                                ));

        // Status aanpassen
        request.setStatus(status);

        return replacementRequestRepository.save(request);
    }
}
