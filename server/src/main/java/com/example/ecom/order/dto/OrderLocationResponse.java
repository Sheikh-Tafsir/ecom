package com.example.ecom.order.dto;

import java.time.Instant;
import java.util.UUID;

public record OrderLocationResponse(
        UUID orderId,
        Double lat,
        Double lng,
        Double heading,
        UUID deliveryManId,
        String deliveryManName,
        Instant updatedAt
) {
}
