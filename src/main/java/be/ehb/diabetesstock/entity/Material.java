
package be.ehb.diabetesstock.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "materials")
@Getter
@Setter
public class Material {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(nullable = false, length = 100)
    private String naam;

    @Column(name = "gebruiksduur_dagen")
    private Integer gebruiksduurDagen;

    @Column(name = "aantal_per_verpakking", nullable = false)
    private Integer aantalPerVerpakking;
}
