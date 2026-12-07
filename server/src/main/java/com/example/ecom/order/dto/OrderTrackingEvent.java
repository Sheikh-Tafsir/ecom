package com.example.ecom.order.dto;

import com.example.ecom.order.enums.OrderStatus;

import java.time.Instant;
import java.util.UUID;

public record OrderTrackingEvent(
        String eventType,
        UUID orderId,
        UUID customerId,
        UUID deliveryManId,
        UUID previousDeliveryManId,
        OrderStatus status,
        OrderLocationResponse location,
        Instant timestamp
) {
    public static OrderTrackingEvent locationUpdated(
            UUID orderId,
            UUID customerId,
            OrderStatus status,
            OrderLocationResponse location
    ) {
        UUID deliveryManId = location != null ? location.deliveryManId() : null;
        return new OrderTrackingEvent(
                "LOCATION_UPDATED",
                orderId,
                customerId,
                deliveryManId,
                null,
                status,
                location,
                Instant.now()
        );
    }

    public static OrderTrackingEvent statusUpdated(UUID orderId, UUID customerId, OrderStatus status) {
        return statusUpdated(orderId, customerId, null, null, status);
    }

    public static OrderTrackingEvent statusUpdated(
            UUID orderId,
            UUID customerId,
            UUID deliveryManId,
            UUID previousDeliveryManId,
            OrderStatus status
    ) {
        return new OrderTrackingEvent(
                "STATUS_UPDATED",
                orderId,
                customerId,
                deliveryManId,
                previousDeliveryManId,
                status,
                null,
                Instant.now()
        );
    }
}
