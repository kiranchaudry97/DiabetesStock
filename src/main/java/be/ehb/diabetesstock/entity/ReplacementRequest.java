
package be.ehb.diabetesstock.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Entity
@Table(name = "replacement_requests")
@Getter
@Setter
public class ReplacementRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "defect_report_id", nullable = false, unique = true)
    private DefectReport defectReport;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "appointment_id", unique = true)
    private Appointment appointment;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "behandelaar_id", nullable = false)
    private User behandelaar;

    @Column(nullable = false)
    private Integer aantal = 1;

    @Column(nullable = false, length = 30)
    private String status;

    @Column(name = "aanvraagdatum", nullable = false)
    private LocalDate aanvraagdatum;

    @Column(length = 255)
    private String opmerking;
}
