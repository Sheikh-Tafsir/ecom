package com.example.ecom.product.assistant.dto;

import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProductFilterOptions {
    @Size(max = 120, message = "Search filter must be at most 120 characters")
    private String search;

    @Size(max = 80, message = "Category filter must be at most 80 characters")
    private String category;

    @Size(max = 40, message = "Sort filter must be at most 40 characters")
    private String sort;

    private BigDecimal minPrice;
    private BigDecimal maxPrice;
    private BigDecimal minRating;
    private Boolean inStock;
}
