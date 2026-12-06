package com.example.ecom.product.sale.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record SaleAnalyticsRow(
        UUID productId,
        String productName,
        int quantity,
        BigDecimal profit,
        BigDecimal unitPrice,
        Instant createdAt
) {
}
