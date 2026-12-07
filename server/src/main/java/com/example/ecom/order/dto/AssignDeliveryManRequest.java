package com.example.ecom.order.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record AssignDeliveryManRequest(
        @NotNull
        UUID deliveryManId,

        @Size(max = 500)
        String comment
) {
}
