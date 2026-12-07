package com.example.ecom.order.dto;

import com.example.ecom.order.enums.OrderStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record UpdateOrderStatusRequest(

        @NotNull
        OrderStatus status,

        @Size(max = 500)
        String comment,

        UUID deliveryManId
) {
    public UpdateOrderStatusRequest(OrderStatus status) {
        this(status, null, null);
    }

    public UpdateOrderStatusRequest(OrderStatus status, String comment) {
        this(status, comment, null);
    }
}
