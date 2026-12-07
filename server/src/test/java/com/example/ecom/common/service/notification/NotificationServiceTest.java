package com.example.ecom.common.service.notification;

import com.example.ecom.common.enums.NotificationType;
import com.example.ecom.common.enums.Permission;
import com.example.ecom.common.dto.NotificationEvent;
import com.example.ecom.common.dto.NotificationListResponse;
import com.example.ecom.common.dto.NotificationResponse;
import com.example.ecom.common.dto.UnreadCountResponse;
import com.example.ecom.common.model.Notification;
import com.example.ecom.common.repository.NotificationRepository;
import com.example.ecom.common.service.MessageService;
import com.example.ecom.user.user.model.User;
import com.example.ecom.user.user.repository.UserRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@org.mockito.junit.jupiter.MockitoSettings(strictness = org.mockito.quality.Strictness.LENIENT)
class NotificationServiceTest {

    @Mock
    private ObjectMapper objectMapper;

    @Mock
    private NotificationPublisher notificationPublisher;

    @InjectMocks
    private NotificationService notificationService;

    private static final UUID USER_ID = UUID.fromString("00000000-0000-0000-0000-000000000042");

    @Test
    @DisplayName("sendToUser should serialize NotificationEvent and publish via NotificationPublisher")
    void sendToUser_publishesToPublisher() throws JsonProcessingException {
        String expectedPayload = "{\"recipientId\":\"" + USER_ID + "\",\"type\":\"INFO\",\"message\":\"Order shipped\"}";

        when(objectMapper.writeValueAsString(any(NotificationEvent.class))).thenReturn(expectedPayload);

        notificationService.sendToUser(USER_ID, "Order shipped", NotificationType.INFO);

        ArgumentCaptor<NotificationEvent> eventCaptor = ArgumentCaptor.forClass(NotificationEvent.class);
        verify(objectMapper).writeValueAsString(eventCaptor.capture());
        NotificationEvent capturedEvent = eventCaptor.getValue();

        assertEquals(USER_ID, capturedEvent.recipientId());
        assertNull(capturedEvent.targetPermissions());
        assertEquals(NotificationType.INFO, capturedEvent.type());
        assertEquals("Order shipped", capturedEvent.message());
        assertNotNull(capturedEvent.createdAt());

        verify(notificationPublisher).publish(expectedPayload);
    }

    @Test
    @DisplayName("sendToUser should do nothing if userId is null")
    void sendToUser_nullUserId_doesNothing() {
        notificationService.sendToUser(null, "Order shipped", NotificationType.INFO);

        verifyNoInteractions(objectMapper);
        verifyNoInteractions(notificationPublisher);
    }

    @Test
    @DisplayName("sendToPermissions should serialize NotificationEvent and publish")
    void sendToPermissions_publishesToPublisher() throws JsonProcessingException {
        List<Permission> permissions = List.of(Permission.ADMIN_ACCESS, Permission.SUPER_ADMIN_ACCESS);
        String expectedPayload = "{\"targetPermissions\":[\"admin:access\",\"super_admin:access\"],\"type\":\"WARNING\",\"message\":\"Low stock\"}";

        when(objectMapper.writeValueAsString(any(NotificationEvent.class))).thenReturn(expectedPayload);

        notificationService.sendToPermissions(permissions, "Low stock", NotificationType.WARNING);

        ArgumentCaptor<NotificationEvent> eventCaptor = ArgumentCaptor.forClass(NotificationEvent.class);
        verify(objectMapper).writeValueAsString(eventCaptor.capture());
        NotificationEvent capturedEvent = eventCaptor.getValue();

        assertNull(capturedEvent.recipientId());
        assertEquals(permissions, capturedEvent.targetPermissions());
        assertEquals(NotificationType.WARNING, capturedEvent.type());
        assertEquals("Low stock", capturedEvent.message());
        assertNotNull(capturedEvent.createdAt());

        verify(notificationPublisher).publish(expectedPayload);
    }

    @Test
    @DisplayName("sendToPermissions should do nothing if permissions list is empty or null")
    void sendToPermissions_emptyPermissions_doesNothing() {
        notificationService.sendToPermissions(Collections.emptyList(), "msg", NotificationType.INFO);
        notificationService.sendToPermissions(null, "msg", NotificationType.INFO);

        verifyNoInteractions(objectMapper);
        verifyNoInteractions(notificationPublisher);
    }

    @Test
    @DisplayName("sendToAdmins should target ADMIN_ACCESS and SUPER_ADMIN_ACCESS permissions")
    void sendToAdmins_targetsAdminPermissions() throws JsonProcessingException {
        when(objectMapper.writeValueAsString(any(NotificationEvent.class))).thenReturn("{\"payload\":\"ok\"}");

        notificationService.sendToAdmins("5 orders pending", NotificationType.WARNING);

        ArgumentCaptor<NotificationEvent> eventCaptor = ArgumentCaptor.forClass(NotificationEvent.class);
        verify(objectMapper).writeValueAsString(eventCaptor.capture());
        NotificationEvent capturedEvent = eventCaptor.getValue();

        assertNull(capturedEvent.recipientId());
        assertEquals(List.of(Permission.SUPER_ADMIN_ACCESS, Permission.ADMIN_ACCESS), capturedEvent.targetPermissions());
        assertEquals(NotificationType.WARNING, capturedEvent.type());
        assertEquals("5 orders pending", capturedEvent.message());

        verify(notificationPublisher).publish("{\"payload\":\"ok\"}");
    }

    @Test
    @DisplayName("sendToUser should handle publisher exception gracefully without throwing")
    void sendToUser_publisherFails_doesNotThrow() throws JsonProcessingException {
        when(objectMapper.writeValueAsString(any())).thenReturn("{\"payload\":\"ok\"}");
        doThrow(new RuntimeException("Redis connection refused"))
                .when(notificationPublisher).publish(anyString());

        assertDoesNotThrow(() -> notificationService.sendToUser(USER_ID, "Order shipped", NotificationType.INFO));
    }

    @Test
    @DisplayName("sendToUser should handle ObjectMapper serialization failure gracefully")
    void sendToUser_serializationFails_doesNotThrow() throws JsonProcessingException {
        when(objectMapper.writeValueAsString(any())).thenThrow(new JsonProcessingException("Serialization failed") {});

        assertDoesNotThrow(() -> notificationService.sendToUser(USER_ID, "Order shipped", NotificationType.INFO));
        verify(notificationPublisher, never()).publish(anyString());
    }

    @Test
    @DisplayName("sendToUser should persist notification with safe link and attach saved ID to event")
    void sendToUser_persistsNotificationAndNormalizesLink() throws JsonProcessingException {
        NotificationRepository repo = mock(NotificationRepository.class);
        UserRepository userRepo = mock(UserRepository.class);
        MessageService msgService = mock(MessageService.class);
        NotificationService persistentService = new NotificationService(
                objectMapper, notificationPublisher, repo, userRepo, msgService
        );

        UUID notifId = UUID.randomUUID();
        when(repo.save(any(Notification.class))).thenAnswer(inv -> {
            Notification n = inv.getArgument(0);
            n.setId(notifId);
            n.setCreatedAt(Instant.parse("2026-12-07T04:00:00Z"));
            return n;
        });
        when(objectMapper.writeValueAsString(any(NotificationEvent.class))).thenReturn("{\"id\":\"" + notifId + "\"}");

        persistentService.sendToUser(USER_ID, "Order approved", NotificationType.SUCCESS, "/orders/123");

        ArgumentCaptor<NotificationEvent> eventCaptor = ArgumentCaptor.forClass(NotificationEvent.class);
        verify(objectMapper).writeValueAsString(eventCaptor.capture());
        assertEquals(notifId, eventCaptor.getValue().id());
        assertEquals("/orders/123", eventCaptor.getValue().link());

        // Unsafe external link is stripped to null
        persistentService.sendToUser(USER_ID, "Check link", NotificationType.INFO, "https://evil.example/phish");
        ArgumentCaptor<Notification> savedCaptor = ArgumentCaptor.forClass(Notification.class);
        verify(repo, times(2)).save(savedCaptor.capture());
        assertNull(savedCaptor.getAllValues().get(1).getLink());
    }

    @Test
    @DisplayName("sendToPermissions should persist a row per active staff recipient")
    void sendToPermissions_persistsForMatchingStaff() throws JsonProcessingException {
        NotificationRepository repo = mock(NotificationRepository.class);
        UserRepository userRepo = mock(UserRepository.class);
        NotificationService persistentService = new NotificationService(
                objectMapper, notificationPublisher, repo, userRepo, null
        );

        UUID adminId = UUID.randomUUID();
        User admin = new User();
        admin.setId(adminId);
        when(userRepo.findActiveUsersWithPermissions(Set.of(Permission.ADMIN_ACCESS)))
                .thenReturn(List.of(admin, admin));
        when(objectMapper.writeValueAsString(any(NotificationEvent.class))).thenReturn("{\"ok\":true}");

        persistentService.sendToPermissions(List.of(Permission.ADMIN_ACCESS), "New order placed", NotificationType.INFO, "/orders/abc");

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<Notification>> listCaptor = ArgumentCaptor.forClass(List.class);
        verify(repo).saveAll(listCaptor.capture());
        assertEquals(1, listCaptor.getValue().size());
        assertEquals(adminId, listCaptor.getValue().get(0).getUserId());
        assertEquals("/orders/abc", listCaptor.getValue().get(0).getLink());
        ArgumentCaptor<NotificationEvent> eventCaptor = ArgumentCaptor.forClass(NotificationEvent.class);
        verify(objectMapper).writeValueAsString(eventCaptor.capture());
        assertNotNull(eventCaptor.getValue().id());
        verify(notificationPublisher).publish("{\"ok\":true}");
    }

    @Test
    @DisplayName("Notification history & read APIs enforce ownership and update state")
    void historyAndReadApis_behaveCorrectly() {
        NotificationRepository repo = mock(NotificationRepository.class);
        MessageService msgService = mock(MessageService.class);
        NotificationService persistentService = new NotificationService(
                objectMapper, notificationPublisher, repo, null, msgService
        );

        UUID notifId = UUID.randomUUID();
        Notification unread = new Notification(USER_ID, NotificationType.SUCCESS, "Approved", "/orders/1", false, null);
        unread.setId(notifId);
        unread.setCreatedAt(Instant.parse("2026-12-07T04:00:00Z"));

        when(repo.findByUserIdOrderByCreatedAtDescIdDesc(USER_ID, PageRequest.of(0, 15)))
                .thenReturn(new PageImpl<>(List.of(unread), PageRequest.of(0, 15), 1));
        when(repo.countByUserIdAndReadFalse(USER_ID)).thenReturn(1L);

        NotificationListResponse list = persistentService.getUserNotifications(USER_ID, PageRequest.of(0, 15));
        assertEquals(1, list.notifications().size());
        assertEquals(1L, list.unreadCount());
        assertEquals("/orders/1", list.notifications().get(0).link());

        UnreadCountResponse countRes = persistentService.getUnreadCount(USER_ID);
        assertEquals(1L, countRes.unreadCount());

        when(repo.findByIdAndUserId(notifId, USER_ID)).thenReturn(Optional.of(unread));
        when(repo.save(any(Notification.class))).thenAnswer(inv -> inv.getArgument(0));
        NotificationResponse readRes = persistentService.markAsRead(notifId, USER_ID);
        assertTrue(readRes.read());
        assertNotNull(readRes.readAt());

        UUID otherId = UUID.randomUUID();
        when(repo.findByIdAndUserId(otherId, USER_ID)).thenReturn(Optional.empty());
        when(msgService.get("error.entity.not.found", "Notification", otherId)).thenReturn("Not found");
        assertThrows(EntityNotFoundException.class, () -> persistentService.markAsRead(otherId, USER_ID));

        UnreadCountResponse markAllRes = persistentService.markAllAsRead(USER_ID);
        assertEquals(0L, markAllRes.unreadCount());
        verify(repo).markAllAsReadForUser(eq(USER_ID), any(Instant.class));
    }
}
