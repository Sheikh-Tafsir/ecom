package com.example.ecom.product.assistant.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProductFilterChatResponse {
    private String reply;
    private ProductFilterOptions filters;
    private List<String> appliedLabels;
    private long matchingCount;
    private boolean usedAi;
    @Builder.Default
    private boolean applyFilters = true;
}
