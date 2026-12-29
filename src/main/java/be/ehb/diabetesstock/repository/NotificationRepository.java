package be.ehb.diabetesstock.repository;

import be.ehb.diabetesstock.entity.Notification;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface NotificationRepository
        extends JpaRepository<Notification, Integer> {

    List<Notification> findByUserIdOrderByAangemaaktOpDesc(Integer userId);

    long countByUserIdAndGelezenFalse(Integer userId);

    List<Notification> findByUserIdAndGelezenFalse(Integer userId);
}
