package com.example.ecom.order.dto;

import com.example.ecom.order.enums.OrderStatus;

import java.util.UUID;

public record OrderDeliveryParticipantsResponse(
        UUID orderId,
        UUID customerId,
        String customerName,
        UUID deliveryManId,
        String deliveryManName,
        OrderStatus status,
        boolean deliveryChatClosed
) {
}
