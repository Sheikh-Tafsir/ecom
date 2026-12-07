package com.example.ecom.common.service.notification;

import com.example.ecom.common.dto.NotificationEvent;
import com.example.ecom.common.dto.NotificationListResponse;
import com.example.ecom.common.dto.NotificationResponse;
import com.example.ecom.common.dto.UnreadCountResponse;
import com.example.ecom.common.enums.NotificationType;
import com.example.ecom.common.enums.Permission;
import com.example.ecom.common.model.Notification;
import com.example.ecom.common.repository.NotificationRepository;
import com.example.ecom.common.service.MessageService;
import com.example.ecom.user.user.model.User;
import com.example.ecom.user.user.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityNotFoundException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

import static com.example.ecom.common.utils.Utils.isEmpty;
import static org.springframework.util.StringUtils.hasText;

@Slf4j
@Service
public class NotificationService {

    public static final String NOTIFICATION_CHANNEL = "ecom:notifications";
    private static final int MAX_MESSAGE_LENGTH = 500;
    private static final int MAX_LINK_LENGTH = 255;
    private static final int MAX_PAGE_SIZE = 100;

    private final ObjectMapper objectMapper;
    @Nullable
    private final NotificationPublisher notificationPublisher;
    @Nullable
    private final NotificationRepository notificationRepository;
    @Nullable
    private final UserRepository userRepository;
    @Nullable
    private final MessageService messageService;

    public NotificationService(ObjectMapper objectMapper) {
        this(objectMapper, null, null, null, null);
    }

    public NotificationService(ObjectMapper objectMapper, @Nullable NotificationPublisher notificationPublisher) {
        this(objectMapper, notificationPublisher, null, null, null);
    }

    @Autowired
    public NotificationService(
            ObjectMapper objectMapper,
            @Nullable NotificationPublisher notificationPublisher,
            @Nullable NotificationRepository notificationRepository,
            @Nullable UserRepository userRepository,
            @Nullable MessageService messageService
    ) {
        this.objectMapper = objectMapper;
        this.notificationPublisher = notificationPublisher;
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
        this.messageService = messageService;
    }

    @Transactional
    public void sendToUser(UUID userId, String message, NotificationType notificationType) {
        sendToUser(userId, message, notificationType, null);
    }

    @Transactional
    public void sendToUser(UUID userId, String message, NotificationType notificationType, @Nullable String link) {
        if (userId == null || !hasText(message) || notificationType == null) {
            return;
        }

        String safeMessage = truncate(message, MAX_MESSAGE_LENGTH);
        String safeLink = normalizeInternalLink(link);
        UUID persistedId = null;
        Instant createdAt = Instant.now();

        if (notificationRepository != null) {
            Notification saved = notificationRepository.save(
                    new Notification(userId, notificationType, safeMessage, safeLink, false, null)
            );
            if (saved != null) {
                persistedId = saved.getId();
                if (saved.getCreatedAt() != null) {
                    createdAt = saved.getCreatedAt();
                }
            }
        }

        NotificationEvent event = new NotificationEvent(
                persistedId,
                userId,
                null,
                notificationType,
                safeMessage,
                safeLink,
                createdAt
        );

        publishAfterCommit(event);
    }

    @Transactional
    public void sendToPermissions(List<Permission> permissions, String message, NotificationType notificationType) {
        sendToPermissions(permissions, message, notificationType, null);
    }

    @Transactional
    public void sendToPermissions(
            List<Permission> permissions,
            String message,
            NotificationType notificationType,
            @Nullable String link
    ) {
        if (isEmpty(permissions) || !hasText(message) || notificationType == null) {
            return;
        }

        String safeMessage = truncate(message, MAX_MESSAGE_LENGTH);
        String safeLink = normalizeInternalLink(link);
        Instant createdAt = Instant.now();

        if (notificationRepository != null && userRepository != null) {
            List<User> recipients = userRepository.findActiveUsersWithPermissions(Set.copyOf(permissions));
            if (recipients != null && !recipients.isEmpty()) {
                List<Notification> entities = recipients.stream()
                        .map(User::getId)
                        .filter(Objects::nonNull)
                        .distinct()
                        .map(uid -> new Notification(uid, notificationType, safeMessage, safeLink, false, null))
                        .toList();
                if (!entities.isEmpty()) {
                    notificationRepository.saveAll(entities);
                }
            }
        }

        NotificationEvent event = new NotificationEvent(
                UUID.randomUUID(),
                null,
                permissions,
                notificationType,
                safeMessage,
                safeLink,
                createdAt
        );

        publishAfterCommit(event);
    }

    @Transactional
    public void sendToAdmins(String message, NotificationType notificationType) {
        sendToAdmins(message, notificationType, null);
    }

    @Transactional
    public void sendToAdmins(String message, NotificationType notificationType, @Nullable String link) {
        sendToPermissions(
                List.of(Permission.SUPER_ADMIN_ACCESS, Permission.ADMIN_ACCESS),
                message,
                notificationType,
                link
        );
    }

    @Transactional(readOnly = true)
    public NotificationListResponse getUserNotifications(UUID userId, Pageable pageable) {
        Objects.requireNonNull(userId, "userId must not be null");
        NotificationRepository repo = requireRepository();

        int pageNumber = pageable != null ? Math.max(pageable.getPageNumber(), 0) : 0;
        int pageSize = pageable != null ? Math.min(Math.max(pageable.getPageSize(), 1), MAX_PAGE_SIZE) : 20;
        Pageable safePageable = PageRequest.of(pageNumber, pageSize);

        Page<Notification> page = repo.findByUserIdOrderByCreatedAtDescIdDesc(userId, safePageable);
        long unreadCount = repo.countByUserIdAndReadFalse(userId);

        List<NotificationResponse> items = page.getContent().stream()
                .map(NotificationResponse::new)
                .toList();

        return new NotificationListResponse(
                items,
                unreadCount,
                page.getNumber(),
                page.getSize(),
                page.getTotalElements(),
                page.getTotalPages()
        );
    }

    @Transactional(readOnly = true)
    public UnreadCountResponse getUnreadCount(UUID userId) {
        Objects.requireNonNull(userId, "userId must not be null");
        return new UnreadCountResponse(requireRepository().countByUserIdAndReadFalse(userId));
    }

    @Transactional
    public NotificationResponse markAsRead(UUID notificationId, UUID userId) {
        Objects.requireNonNull(notificationId, "notificationId must not be null");
        Objects.requireNonNull(userId, "userId must not be null");
        NotificationRepository repo = requireRepository();

        Notification notification = repo.findByIdAndUserId(notificationId, userId)
                .orElseThrow(() -> new EntityNotFoundException(
                        messageService != null
                                ? messageService.get("error.entity.not.found", "Notification", notificationId)
                                : "Notification not found: " + notificationId
                ));

        if (!notification.isRead()) {
            notification.setRead(true);
            notification.setReadAt(Instant.now());
            notification = repo.save(notification);
        }

        return new NotificationResponse(notification);
    }

    @Transactional
    public UnreadCountResponse markAllAsRead(UUID userId) {
        Objects.requireNonNull(userId, "userId must not be null");
        requireRepository().markAllAsReadForUser(userId, Instant.now());
        return new UnreadCountResponse(0);
    }

    private NotificationRepository requireRepository() {
        if (notificationRepository == null) {
            throw new IllegalStateException("NotificationRepository is not configured");
        }
        return notificationRepository;
    }

    private void publishAfterCommit(NotificationEvent event) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    publish(event);
                }
            });
        } else {
            publish(event);
        }
    }

    private void publish(NotificationEvent event) {
        if (notificationPublisher == null) {
            log.info("NotificationPublisher is null (Redis not enabled). Skipping notification: {}", event);
            return;
        }

        try {
            notificationPublisher.publish(objectMapper.writeValueAsString(event));
        } catch (Exception e) {
            log.warn("Failed to publish notification: {}", e.getMessage(), e);
        }
    }

    private static String truncate(String value, int maxLength) {
        String trimmed = value.trim();
        return trimmed.length() > maxLength ? trimmed.substring(0, maxLength) : trimmed;
    }

    @Nullable
    static String normalizeInternalLink(@Nullable String link) {
        if (!hasText(link)) {
            return null;
        }
        String trimmed = link.trim();
        if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.contains("\\")) {
            return null;
        }
        for (int i = 0; i < trimmed.length(); i++) {
            char ch = trimmed.charAt(i);
            if (Character.isWhitespace(ch) || Character.isISOControl(ch)) {
                return null;
            }
        }
        return trimmed.length() > MAX_LINK_LENGTH ? trimmed.substring(0, MAX_LINK_LENGTH) : trimmed;
    }
}