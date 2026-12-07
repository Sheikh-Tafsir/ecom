package com.example.ecom.common.controller;

import com.example.ecom.common.dto.ApiResponse;
import com.example.ecom.common.dto.CustomUserDetails;
import com.example.ecom.common.dto.NotificationListResponse;
import com.example.ecom.common.dto.NotificationResponse;
import com.example.ecom.common.dto.UnreadCountResponse;
import com.example.ecom.common.enums.NotificationType;
import com.example.ecom.common.service.MessageService;
import com.example.ecom.common.service.notification.NotificationService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class NotificationControllerTest {

    @Mock
    private NotificationService notificationService;

    @Mock
    private MessageService messageService;

    @InjectMocks
    private NotificationController controller;

    private static final UUID USER_ID = UUID.fromString("00000000-0000-0000-0000-000000000042");

    private CustomUserDetails userDetails() {
        return new CustomUserDetails(USER_ID, "user@example.com", true, List.of());
    }

    @Test
    void getNotifications_returnsUserNotifications() {
        PageRequest pageable = PageRequest.of(0, 15);
        NotificationResponse item = new NotificationResponse(
                UUID.randomUUID(),
                NotificationType.SUCCESS,
                "Order approved",
                "/orders/123",
                false,
                null,
                Instant.parse("2026-12-07T04:00:00Z")
        );
        NotificationListResponse list = new NotificationListResponse(List.of(item), 1L, 0, 15, 1L, 1);
        when(notificationService.getUserNotifications(USER_ID, pageable)).thenReturn(list);
        when(messageService.get("successfully.found", "Notifications")).thenReturn("Notifications found");

        ResponseEntity<ApiResponse<NotificationListResponse>> response =
                controller.getNotifications(pageable, userDetails());

        assertEquals(200, response.getStatusCode().value());
        assertNotNull(response.getBody());
        assertEquals(1, response.getBody().getData().notifications().size());
        verify(notificationService).getUserNotifications(USER_ID, pageable);
    }

    @Test
    void getUnreadCount_returnsUnreadCount() {
        when(notificationService.getUnreadCount(USER_ID)).thenReturn(new UnreadCountResponse(4L));
        when(messageService.get("successfully.found", "Unread notification count")).thenReturn("Found");

        ResponseEntity<ApiResponse<UnreadCountResponse>> response = controller.getUnreadCount(userDetails());

        assertEquals(200, response.getStatusCode().value());
        assertNotNull(response.getBody());
        assertEquals(4L, response.getBody().getData().unreadCount());
    }

    @Test
    void markAsRead_delegatesToService() {
        UUID notifId = UUID.randomUUID();
        NotificationResponse read = new NotificationResponse(
                notifId,
                NotificationType.INFO,
                "Courier assigned",
                "/orders/123",
                true,
                Instant.parse("2026-12-07T04:10:00Z"),
                Instant.parse("2026-12-07T04:00:00Z")
        );
        when(notificationService.markAsRead(notifId, USER_ID)).thenReturn(read);
        when(messageService.get("successfully.updated", "Notification")).thenReturn("Updated");

        ResponseEntity<ApiResponse<NotificationResponse>> response =
                controller.markAsRead(notifId, userDetails());

        assertEquals(200, response.getStatusCode().value());
        assertNotNull(response.getBody());
        assertTrue(response.getBody().getData().read());
    }

    @Test
    void markAllAsRead_resetsUnreadCount() {
        when(notificationService.markAllAsRead(USER_ID)).thenReturn(new UnreadCountResponse(0L));
        when(messageService.get("successfully.updated", "Notifications")).thenReturn("Updated");

        ResponseEntity<ApiResponse<UnreadCountResponse>> response = controller.markAllAsRead(userDetails());

        assertEquals(200, response.getStatusCode().value());
        assertNotNull(response.getBody());
        assertEquals(0L, response.getBody().getData().unreadCount());
    }

    @Test
    void unauthenticatedRequests_throwAccessDenied() {
        assertThrows(AccessDeniedException.class, () -> controller.getUnreadCount(null));
        assertThrows(AccessDeniedException.class, () -> controller.markAllAsRead(null));
    }
}
