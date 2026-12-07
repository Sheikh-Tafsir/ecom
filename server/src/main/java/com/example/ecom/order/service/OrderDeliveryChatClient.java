package com.example.ecom.order.service;

import com.example.ecom.order.dto.DeliveryChatSyncRequest;
import com.example.ecom.order.model.Order;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

import java.util.UUID;
import java.util.concurrent.Executor;

/**
 * Synchronizes order courier assignment, reassignment, and terminal closure with Chat Server.
 * Executes after transaction commit when an active transaction synchronization exists so database
 * changes are always visible and external chat hiccups never roll back order fulfillment.
 */
@Slf4j
@Service
public class OrderDeliveryChatClient {

    private static final int MAX_ATTEMPTS = 2;

    private final String chatServiceUrl;
    private final String internalServiceKey;
    @Nullable
    private final Executor taskExecutor;
    private final RestClient restClient;

    public OrderDeliveryChatClient(
            @Value("${app.chat-service.url}") String chatServiceUrl,
            @Value("${app.internal.service-key}") String internalServiceKey
    ) {
        this(chatServiceUrl, internalServiceKey, null);
    }

    @Autowired
    public OrderDeliveryChatClient(
            @Value("${app.chat-service.url}") String chatServiceUrl,
            @Value("${app.internal.service-key}") String internalServiceKey,
            @Nullable @Qualifier("taskExecutor") Executor taskExecutor
    ) {
        this(chatServiceUrl, internalServiceKey, taskExecutor, buildDefaultRestClient());
    }

    OrderDeliveryChatClient(
            String chatServiceUrl,
            String internalServiceKey,
            @Nullable Executor taskExecutor,
            RestClient restClient
    ) {
        this.chatServiceUrl = chatServiceUrl;
        this.internalServiceKey = internalServiceKey;
        this.taskExecutor = taskExecutor;
        this.restClient = restClient;
    }

    private static RestClient buildDefaultRestClient() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(2000);
        factory.setReadTimeout(3000);
        return RestClient.builder()
                .requestFactory(factory)
                .build();
    }

    public void syncOrderDeliveryChat(Order order, UUID previousDeliveryManId, UUID actorId) {
        if (order == null || order.getId() == null) {
            return;
        }
        UUID customerId = order.getUser() != null ? order.getUser().getId() : null;
        UUID deliveryManId = order.getDeliveryMan() != null ? order.getDeliveryMan().getId() : null;
        String deliveryManName = order.getDeliveryMan() != null ? order.getDeliveryMan().getName() : null;
        boolean closed = order.getStatus() != null && order.getStatus().isDeliveryChatClosedStatus();

        if (deliveryManId == null && previousDeliveryManId == null && !closed) {
            return;
        }

        DeliveryChatSyncRequest payload = new DeliveryChatSyncRequest(
                order.getId(),
                customerId,
                deliveryManId,
                deliveryManName,
                previousDeliveryManId,
                order.getStatus(),
                closed,
                actorId
        );

        Runnable dispatch = () -> {
            if (taskExecutor != null) {
                try {
                    taskExecutor.execute(() -> sendSyncRequest(payload));
                } catch (Exception e) {
                    log.warn("Failed to submit async delivery chat sync for order {}, falling back to inline: {}",
                            payload.orderId(), e.getMessage());
                    sendSyncRequest(payload);
                }
            } else {
                sendSyncRequest(payload);
            }
        };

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

    void sendSyncRequest(DeliveryChatSyncRequest payload) {
        if (chatServiceUrl == null || chatServiceUrl.isBlank()) {
            return;
        }
        for (int attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
            try {
                restClient.post()
                        .uri(chatServiceUrl + "/chats/internal/delivery/sync")
                        .header("X-Internal-Service-Key", internalServiceKey != null ? internalServiceKey : "")
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(payload)
                        .retrieve()
                        .toBodilessEntity();
                return;
            } catch (HttpClientErrorException e) {
                if (!isRetryableClientError(e)) {
                    log.warn("Non-retryable client error syncing delivery chat for order {}: {}",
                            payload.orderId(), e.getMessage());
                    return;
                }
                logRetryOrFailure(payload.orderId(), attempt, e);
            } catch (Exception e) {
                logRetryOrFailure(payload.orderId(), attempt, e);
            }
        }
    }

    private static boolean isRetryableClientError(HttpClientErrorException e) {
        int code = e.getStatusCode().value();
        return code == 408 || code == 429;
    }

    private static void logRetryOrFailure(UUID orderId, int attempt, Exception e) {
        if (attempt < MAX_ATTEMPTS) {
            log.warn("Transient failure syncing delivery chat for order {} (attempt {}/{}), retrying: {}",
                    orderId, attempt, MAX_ATTEMPTS, e.getMessage());
        } else {
            log.warn("Failed to sync delivery chat for order {} after {} attempts: {}",
                    orderId, MAX_ATTEMPTS, e.getMessage());
        }
    }
}
