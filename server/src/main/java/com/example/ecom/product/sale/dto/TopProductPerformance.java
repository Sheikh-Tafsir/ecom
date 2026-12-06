package com.example.ecom.product.sale.dto;

import java.math.BigDecimal;
import java.util.UUID;

public record TopProductPerformance(
        UUID productId,
        String name,
        BigDecimal profit,
        BigDecimal revenue,
        long units
) {
}
