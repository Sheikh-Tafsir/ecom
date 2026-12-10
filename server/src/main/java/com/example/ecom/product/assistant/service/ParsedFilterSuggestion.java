package com.example.ecom.product.assistant.service;

import com.example.ecom.product.assistant.dto.ProductFilterOptions;

record ParsedFilterSuggestion(ProductFilterOptions options, String reply, boolean applyFilters) {
    ParsedFilterSuggestion(ProductFilterOptions options, String reply) {
        this(options, reply, true);
    }
}
