package be.ehb.diabetesstock.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Entity
@Table(name = "defect_reports")
@Getter
@Setter
public class DefectReport {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @ManyToOne
    @JoinColumn(name = "patient_id", nullable = false)
    private User patient;

    @ManyToOne
    @JoinColumn(name = "material_id", nullable = false)
    private Material material;

    @Column(nullable = false, length = 100)
    private String serienummer;

    @Column(name = "installatiedatum")
    private LocalDate installatiedatum;

    @Column(nullable = false)
    private LocalDate defectdatum;

    @Column(nullable = false, length = 255)
    private String reden;

    @Column(nullable = false, length = 30)
    private String status;

    @Column(length = 255)
    private String opmerking;
}