
package be.ehb.diabetesstock.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Entity
@Table(
        name = "defect_pickup_options",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_defect_pickup_report_date",
                        columnNames = {
                                "defect_report_id",
                                "ophaaldatum"
                        }
                )
        }
)
@Getter
@Setter
public class DefectPickupOption {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(
            name = "defect_report_id",
            nullable = false
    )
    private DefectReport defectReport;

    @Column(
            name = "ophaaldatum",
            nullable = false
    )
    private LocalDate ophaaldatum;
}
