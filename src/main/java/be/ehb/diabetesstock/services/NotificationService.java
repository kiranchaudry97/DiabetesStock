package be.ehb.diabetesstock.services;

import be.ehb.diabetesstock.dto.NotificationResponse;
import be.ehb.diabetesstock.entity.Notification;
import be.ehb.diabetesstock.entity.User;
import be.ehb.diabetesstock.repository.NotificationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;

    public NotificationService(
            NotificationRepository notificationRepository) {
        this.notificationRepository = notificationRepository;
    }

    // ==========================================
    // NOTIFICATIE AANMAKEN
    // ==========================================

    @Transactional
    public Notification maakNotificatie(
            User patient,
            String titel,
            String bericht,
            String type) {

        Notification notification = new Notification();
        notification.setUser(patient);
        notification.setTitel(titel);
        notification.setBericht(bericht);
        notification.setType(type);
        notification.setGelezen(false);

        return notificationRepository.save(notification);
    }

    // ==========================================
    // ALLE NOTIFICATIES OPHALEN EN LEZEN
    // ==========================================

    @Transactional
    public List<NotificationResponse> haalOpEnMarkeerAlsGelezen(
            Integer userId) {

        List<Notification> notifications =
                notificationRepository
                        .findByUserIdOrderByAangemaaktOpDesc(userId);

        notifications.stream()
                .filter(notification -> !notification.isGelezen())
                .forEach(notification -> notification.setGelezen(true));

        notificationRepository.saveAll(notifications);

        return notifications.stream()
                .map(this::naarResponse)
                .toList();
    }

    // ==========================================
    // AANTAL ONGELEZEN NOTIFICATIES
    // ==========================================

    @Transactional(readOnly = true)
    public long telOngelezen(Integer userId) {
        return notificationRepository
                .countByUserIdAndGelezenFalse(userId);
    }

    private NotificationResponse naarResponse(
            Notification notification) {

        return new NotificationResponse(
                notification.getId(),
                notification.getTitel(),
                notification.getBericht(),
                notification.getType(),
                notification.isGelezen(),
                notification.getAangemaaktOp()
        );
    }
}
