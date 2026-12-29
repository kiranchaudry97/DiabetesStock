package be.ehb.diabetesstock.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "notifications")
@Getter
@Setter
public class Notification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 120)
    private String titel;

    @Column(nullable = false, length = 1000)
    private String bericht;

    @Column(nullable = false, length = 40)
    private String type;

    @Column(nullable = false)
    private boolean gelezen = false;

    @Column(name = "aangemaakt_op", nullable = false)
    private LocalDateTime aangemaaktOp;

    @PrePersist
    protected void bijAanmaken() {
        if (aangemaaktOp == null) {
            aangemaaktOp = LocalDateTime.now();
        }
    }
}
