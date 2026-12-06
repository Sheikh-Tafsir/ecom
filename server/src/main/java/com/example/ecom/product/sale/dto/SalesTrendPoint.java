package com.example.ecom.product.sale.dto;

import java.math.BigDecimal;

public record SalesTrendPoint(
        String date,
        BigDecimal profit,
        BigDecimal revenue,
        long units
) {
}
