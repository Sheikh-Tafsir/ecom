package com.example.ecom.order.dto;

import com.example.ecom.order.enums.OrderStatus;
import com.example.ecom.order.enums.PaymentMethod;
import com.example.ecom.order.model.Order;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class OrderResponse {
    private UUID id;
    private UUID userId;
    private String userName;
    private UUID deliveryManId;
    private String deliveryManName;
    private String deliveryManImage;
    private BigDecimal totalPrice;
    private OrderStatus status;
    private String name;
    private String address;
    private Double deliveryLat;
    private Double deliveryLng;
    private String phone;
    private Set<OrderItemResponse> items;
    private List<OrderStatusHistoryResponse> statusHistories;
    private PaymentMethod paymentMethod;
    private boolean paid;
    private Instant createdAt;
    private Instant updatedAt;

    public OrderResponse(Order order) {
        id = order.getId();
        if (order.getUser() != null) {
            userId = order.getUser().getId();
            userName = order.getUser().getName();
        }
        if (order.getDeliveryMan() != null) {
            deliveryManId = order.getDeliveryMan().getId();
            deliveryManName = order.getDeliveryMan().getName();
            deliveryManImage = order.getDeliveryMan().getImage();
        }
        totalPrice = order.getTotalPrice();
        status = order.getStatus();
        name = order.getName();
        address = order.getAddress();
        deliveryLat = order.getDeliveryLat();
        deliveryLng = order.getDeliveryLng();
        phone = order.getPhone();
        items = order.getItems()
                .stream()
                .map(OrderItemResponse::new).collect(Collectors.toSet());
        if (order.getStatusHistories() != null) {
            statusHistories = order.getStatusHistories()
                    .stream()
                    .map(OrderStatusHistoryResponse::new)
                    .collect(Collectors.toList());
        }
        paymentMethod = order.getPaymentMethod();
        paid = order.isPaid();
        createdAt = order.getCreatedAt();
        updatedAt = order.getUpdatedAt();
    }
}
