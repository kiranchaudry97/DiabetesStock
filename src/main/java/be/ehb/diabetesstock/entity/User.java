
package be.ehb.diabetesstock.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "users")
@Getter
@Setter
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(nullable = false, length = 100)
    private String naam;

    @Column(nullable = false, unique = true, length = 150)
    private String email;

    @Column(name = "wachtwoord_hash", nullable = false, length = 255)
    private String wachtwoordHash;

    @Column(nullable = false, length = 20)
    private String rol;

    @Column(name = "rijksregisternummer", length = 15)
    private String rijksregisternummer;

    // Accountstatus
    @Column(nullable = false)
    private boolean actief = true;
}
