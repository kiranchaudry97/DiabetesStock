
package be.ehb.diabetesstock.repository;

import be.ehb.diabetesstock.entity.PatientInvitation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface PatientInvitationRepository
        extends JpaRepository<PatientInvitation, Integer> {

    // Uitnodiging zoeken via de gehashte token.
    Optional<PatientInvitation> findByTokenHash(String tokenHash);

    // Alle uitnodigingen van een patiënt verwijderen.
    void deleteByUser_Id(Integer userId);

}
