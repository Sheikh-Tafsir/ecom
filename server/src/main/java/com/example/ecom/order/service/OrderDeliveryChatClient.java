package com.example.ecom.order.service;

import com.example.ecom.order.dto.DeliveryChatSyncRequest;
import com.example.ecom.order.model.Order;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.client.RestClient;

import java.util.UUID;

/**
 * Synchronizes order courier assignment, reassignment, and terminal closure with Chat Server.
 * Executes after transaction commit when an active transaction synchronization exists so database
 * changes are always visible and external chat hiccups never roll back order fulfillment.
 */
@Slf4j
@Service
public class OrderDeliveryChatClient {

    private final String chatServiceUrl;
    private final String internalServiceKey;
    private final RestClient restClient;

    public OrderDeliveryChatClient(
            @Value("${app.chat-service.url}") String chatServiceUrl,
            @Value("${app.internal.service-key}") String internalServiceKey
    ) {
        this.chatServiceUrl = chatServiceUrl;
        this.internalServiceKey = internalServiceKey;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(2000);
        factory.setReadTimeout(3000);
        this.restClient = RestClient.builder()
                .requestFactory(factory)
                .build();
    }

    public void syncOrderDeliveryChat(Order order, UUID previousDeliveryManId, UUID actorId) {
        if (order == null || order.getId() == null) {
            return;
        }
        UUID customerId = order.getUser() != null ? order.getUser().getId() : null;
        UUID deliveryManId = order.getDeliveryMan() != null ? order.getDeliveryMan().getId() : null;
        boolean closed = order.getStatus() != null && order.getStatus().isDeliveryChatClosedStatus();

        if (deliveryManId == null && previousDeliveryManId == null && !closed) {
            return;
        }

        DeliveryChatSyncRequest payload = new DeliveryChatSyncRequest(
                order.getId(),
                customerId,
                deliveryManId,
                previousDeliveryManId,
                order.getStatus(),
                closed,
                actorId
        );

        Runnable dispatch = () -> sendSyncRequest(payload);
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    dispatch.run();
                }
            });
        } else {
            dispatch.run();
        }
    }

    private void sendSyncRequest(DeliveryChatSyncRequest payload) {
        if (chatServiceUrl == null || chatServiceUrl.isBlank()) {
            return;
        }
        try {
            restClient.post()
                    .uri(chatServiceUrl + "/chats/internal/delivery/sync")
                    .header("X-Internal-Service-Key", internalServiceKey != null ? internalServiceKey : "")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception e) {
            log.warn("Failed to sync delivery chat for order {}: {}", payload.orderId(), e.getMessage());
        }
    }
}
