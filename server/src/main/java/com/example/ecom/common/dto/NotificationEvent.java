package com.example.ecom.common.dto;

import com.example.ecom.common.enums.NotificationType;
import com.example.ecom.common.enums.Permission;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record NotificationEvent(
        UUID id,
        UUID recipientId,
        List<Permission> targetPermissions,
        NotificationType type,
        String message,
        String link,
        Instant createdAt
) {
    public NotificationEvent(UUID recipientId, List<Permission> targetPermissions, NotificationType type, String message) {
        this(null, recipientId, targetPermissions, type, message, null, Instant.now());
    }

    public NotificationEvent(UUID recipientId, List<Permission> targetPermissions, NotificationType type, String message, Instant createdAt) {
        this(null, recipientId, targetPermissions, type, message, null, createdAt);
    }
}
