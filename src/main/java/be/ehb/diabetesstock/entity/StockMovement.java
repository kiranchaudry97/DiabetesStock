
package be.ehb.diabetesstock.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "stock_movements")
@Getter
@Setter
public class StockMovement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @ManyToOne
    @JoinColumn(name = "material_id", nullable = false)
    private Material material;

    @Column(nullable = false, length = 20)
    private String type;

    @Column(nullable = false)
    private Integer aantal;

    @Column(nullable = false)
    private LocalDateTime datum;

    @ManyToOne
    @JoinColumn(name = "uitgevoerd_door_user_id", nullable = false)
    private User uitgevoerdDoor;

    @ManyToOne
    @JoinColumn(name = "van_user_id")
    private User vanUser;

    @ManyToOne
    @JoinColumn(name = "naar_user_id")
    private User naarUser;

    @Column(length = 255)
    private String opmerking;
}
