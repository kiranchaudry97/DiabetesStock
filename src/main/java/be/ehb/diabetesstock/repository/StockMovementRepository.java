
package be.ehb.diabetesstock.repository;

import be.ehb.diabetesstock.entity.StockMovement;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StockMovementRepository
        extends JpaRepository<StockMovement, Integer> {

    List<StockMovement> findByMaterialId(Integer materialId);

    List<StockMovement> findByUitgevoerdDoorId(Integer userId);

    List<StockMovement> findByVanUserId(Integer userId);

    List<StockMovement> findByNaarUserId(Integer userId);

    // Alle voorraadbewegingen waarbij een gebruiker betrokken is.
    // Hieronder vallen ook de eerste voorraadregistraties (BEGINVOORRAAD).
    List<StockMovement>
    findByUitgevoerdDoorIdOrVanUserIdOrNaarUserIdOrderByDatumDesc(
            Integer uitgevoerdDoorId,
            Integer vanUserId,
            Integer naarUserId
    );
}
