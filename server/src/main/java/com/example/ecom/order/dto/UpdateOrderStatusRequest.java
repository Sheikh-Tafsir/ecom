package com.example.ecom.order.dto;

import com.example.ecom.order.enums.OrderStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateOrderStatusRequest(

        @NotNull
        OrderStatus status,

        @Size(max = 500)
        String comment
) {
    public UpdateOrderStatusRequest(OrderStatus status) {
        this(status, null);
    }
}
