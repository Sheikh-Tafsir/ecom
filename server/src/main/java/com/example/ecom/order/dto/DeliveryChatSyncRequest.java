package com.example.ecom.order.dto;

import com.example.ecom.order.enums.OrderStatus;

import java.util.UUID;

public record DeliveryChatSyncRequest(
        UUID orderId,
        UUID customerId,
        UUID deliveryManId,
        UUID previousDeliveryManId,
        OrderStatus status,
        boolean closed,
        UUID actorId
) {
}
