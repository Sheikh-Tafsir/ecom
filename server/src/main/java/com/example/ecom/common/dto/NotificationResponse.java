package com.example.ecom.common.dto;

import com.example.ecom.common.enums.NotificationType;
import com.example.ecom.common.model.Notification;

import java.time.Instant;
import java.util.UUID;

public record NotificationResponse(
        UUID id,
        NotificationType type,
        String message,
        String link,
        boolean read,
        Instant readAt,
        Instant createdAt
) {
    public NotificationResponse(Notification notification) {
        this(
                notification.getId(),
                notification.getType(),
                notification.getMessage(),
                notification.getLink(),
                notification.isRead(),
                notification.getReadAt(),
                notification.getCreatedAt()
        );
    }
}
