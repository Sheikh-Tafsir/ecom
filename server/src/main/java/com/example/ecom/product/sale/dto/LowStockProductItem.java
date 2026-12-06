package com.example.ecom.product.sale.dto;

import com.example.ecom.product.product.enums.ProductStatus;

import java.math.BigDecimal;
import java.util.UUID;

public record LowStockProductItem(
        UUID id,
        String name,
        int quantity,
        BigDecimal price,
        ProductStatus status
) {
}
