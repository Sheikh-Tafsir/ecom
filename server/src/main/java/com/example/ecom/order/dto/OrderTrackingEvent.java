package com.example.ecom.order.dto;

import com.example.ecom.order.enums.OrderStatus;

import java.time.Instant;
import java.util.UUID;

public record OrderTrackingEvent(
        String eventType,
        UUID orderId,
        UUID customerId,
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
        return new OrderTrackingEvent("LOCATION_UPDATED", orderId, customerId, status, location, Instant.now());
    }

    public static OrderTrackingEvent statusUpdated(UUID orderId, UUID customerId, OrderStatus status) {
        return new OrderTrackingEvent("STATUS_UPDATED", orderId, customerId, status, null, Instant.now());
    }
}
