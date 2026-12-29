
package be.ehb.diabetesstock.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "defect_reports",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_defect_report_serienummer",
                        columnNames = "serienummer"
                )
        }
)
@Getter
@Setter
public class DefectReport {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    // Patiënt die de defectmelding registreert
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "patient_id", nullable = false)
    private User patient;

    // Materiaal waarop de defectmelding betrekking heeft
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "material_id", nullable = false)
    private Material material;

    // Serienummer van de defecte sensor
    @Column(nullable = false, length = 100)
    private String serienummer;

    // Datum waarop de sensor geïnstalleerd werd
    @Column(name = "installatiedatum")
    private LocalDate installatiedatum;

    // Datum waarop het defect werd vastgesteld
    @Column(nullable = false)
    private LocalDate defectdatum;

    // Reden van het defect
    @Column(nullable = false, length = 255)
    private String reden;

    // Status van de defectmelding
    @Column(nullable = false, length = 30)
    private String status;

    // Extra opmerkingen
    @Column(length = 255)
    private String opmerking;

    // Datum en tijd waarop de defectmelding werd geregistreerd
    @Column(name = "registratiedatum", updatable = false)
    private LocalDateTime registratiedatum;

    @PrePersist
    protected void onCreate() {
        if (registratiedatum == null) {
            registratiedatum = LocalDateTime.now();
        }
    }

    // Datum gekozen door de patiënt
    @Column(name = "gekozen_ophaaldatum")
    private LocalDate gekozenOphaaldatum;

    // Moment waarop de defecte sensor effectief werd opgehaald
    @Column(name = "opgehaald_op")
    private LocalDateTime opgehaaldOp;
}
