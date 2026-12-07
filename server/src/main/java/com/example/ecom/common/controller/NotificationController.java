package com.example.ecom.common.controller;

import com.example.ecom.common.dto.ApiResponse;
import com.example.ecom.common.dto.CustomUserDetails;
import com.example.ecom.common.dto.NotificationListResponse;
import com.example.ecom.common.dto.NotificationResponse;
import com.example.ecom.common.dto.UnreadCountResponse;
import com.example.ecom.common.service.MessageService;
import com.example.ecom.common.service.notification.NotificationService;
import com.example.ecom.common.utils.ResponseUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notificationService;

    private final MessageService messageService;

    @GetMapping
    public ResponseEntity<ApiResponse<NotificationListResponse>> getNotifications(
            @PageableDefault(size = 20) Pageable pageable,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        NotificationListResponse response = notificationService.getUserNotifications(requireUserId(userDetails), pageable);
        return ResponseUtils.ok(response, messageService.get("successfully.found", "Notifications"));
    }

    @GetMapping("/unread-count")
    public ResponseEntity<ApiResponse<UnreadCountResponse>> getUnreadCount(
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        UnreadCountResponse response = notificationService.getUnreadCount(requireUserId(userDetails));
        return ResponseUtils.ok(response, messageService.get("successfully.found", "Unread notification count"));
    }

    @PatchMapping("/{id}/read")
    public ResponseEntity<ApiResponse<NotificationResponse>> markAsRead(
            @PathVariable UUID id,
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        NotificationResponse response = notificationService.markAsRead(id, requireUserId(userDetails));
        return ResponseUtils.ok(response, messageService.get("successfully.updated", "Notification"));
    }

    @PatchMapping("/read-all")
    public ResponseEntity<ApiResponse<UnreadCountResponse>> markAllAsRead(
            @AuthenticationPrincipal CustomUserDetails userDetails
    ) {
        UnreadCountResponse response = notificationService.markAllAsRead(requireUserId(userDetails));
        return ResponseUtils.ok(response, messageService.get("successfully.updated", "Notifications"));
    }

    private static UUID requireUserId(CustomUserDetails userDetails) {
        if (userDetails == null || userDetails.getId() == null) {
            throw new AccessDeniedException("Authentication required");
        }
        return userDetails.getId();
    }
}
