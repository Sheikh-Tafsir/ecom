package com.example.ecom.product.sale.dto;

import com.example.ecom.order.enums.OrderStatus;

import java.math.BigDecimal;

public record OrderFunnelItem(
        OrderStatus status,
        long count,
        BigDecimal totalAmount
) {
    public OrderFunnelItem {
        totalAmount = totalAmount == null ? BigDecimal.ZERO : totalAmount;
    }
}
