package com.example.ecom.order.validator;

import com.example.ecom.order.dto.CreateOrderRequest;
import com.example.ecom.order.dto.CreateOrderItemRequest;
import org.springframework.stereotype.Component;
import org.springframework.validation.Errors;

import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

import static com.example.ecom.common.utils.Utils.isEmpty;

@Component
public class OrderValidator {

    public void validate(CreateOrderRequest request, Errors errors) {
        if ((request.deliveryLat() == null) != (request.deliveryLng() == null)) {
            errors.rejectValue("deliveryLat", "error.order.location.incomplete",
                    "Both delivery latitude and longitude must be provided together");
            return;
        }

        if (isEmpty(request.items())) {
            return;
        }

        Set<UUID> productIds = new HashSet<>();

        for (CreateOrderItemRequest item : request.items()) {
            if (item == null) {
                continue;
            }

            if (item.productId() != null && !productIds.add(item.productId())) {
                errors.rejectValue("items", "error.order.product.duplicate", "Duplicate product is not allowed");
                return;
            }
        }
    }
}
