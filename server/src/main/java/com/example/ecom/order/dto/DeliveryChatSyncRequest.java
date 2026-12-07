package com.example.ecom.order.dto;

import com.example.ecom.order.enums.OrderStatus;

import java.util.UUID;

public record DeliveryChatSyncRequest(
        UUID orderId,
        UUID customerId,
        UUID deliveryManId,
        String deliveryManName,
        UUID previousDeliveryManId,
        OrderStatus status,
        boolean closed,
        UUID actorId
) {
}
