package com.example.ecom.order.dto;

import com.example.ecom.order.enums.PaymentMethod;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record CreateOrderRequest(

        @NotEmpty
        List<@Valid CreateOrderItemRequest> items,

        @Size(min = 2, max = 31)
        String name,

        @NotBlank
        @Size(min = 11, max = 11)
        String phone,

        @NotBlank
        @Size(min = 5, max = 1023)
        String address,

        @NotNull
        PaymentMethod paymentMethod,

        @DecimalMin(value = "-90.0", message = "Latitude must be >= -90")
        @DecimalMax(value = "90.0", message = "Latitude must be <= 90")
        Double deliveryLat,

        @DecimalMin(value = "-180.0", message = "Longitude must be >= -180")
        @DecimalMax(value = "180.0", message = "Longitude must be <= 180")
        Double deliveryLng
) {
    public CreateOrderRequest(
            List<CreateOrderItemRequest> items,
            String name,
            String phone,
            String address,
            PaymentMethod paymentMethod
    ) {
        this(items, name, phone, address, paymentMethod, null, null);
    }
}
