package com.example.ecom.product.assistant.service;

import com.example.ecom.product.assistant.dto.ProductFilterChatRequest;
import com.example.ecom.product.assistant.dto.ProductFilterChatResponse;
import com.example.ecom.product.assistant.dto.ProductFilterOptions;
import com.example.ecom.product.category.model.Category;
import com.example.ecom.product.category.service.CategoryService;
import com.example.ecom.product.product.service.ProductService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Objects;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class GeminiProductFilterService {

    private final GeminiFilterClient geminiFilterClient;
    private final CategoryService categoryService;
    private final ProductService productService;

    /**
     * Converts a shopper's natural-language query into validated catalog filters and counts live matching products.
     */
    public ProductFilterChatResponse suggestFilters(ProductFilterChatRequest request) {
        String userMessage = request.getMessage() == null ? "" : request.getMessage().trim();
        List<String> validCategories = loadValidCategories();

        Optional<ParsedFilterSuggestion> aiSuggestion =
                geminiFilterClient.suggest(userMessage, validCategories, request.getCurrentFilters());

        boolean usedAi = aiSuggestion.isPresent();
        ParsedFilterSuggestion parsed = aiSuggestion.orElseGet(
                () -> FallbackFilterParser.parse(userMessage, validCategories, request.getCurrentFilters())
        );

        ProductFilterOptions sanitized = ProductFilterSanitizer.sanitize(parsed.options(), validCategories);
        List<String> labels = ProductFilterSanitizer.buildAppliedLabels(sanitized);
        long matchingCount = productService.countMatchingProducts(sanitized);
        String reply = formatReply(parsed.reply(), labels, matchingCount, usedAi);

        return ProductFilterChatResponse.builder()
                .reply(reply)
                .filters(sanitized)
                .appliedLabels(labels)
                .matchingCount(matchingCount)
                .usedAi(usedAi)
                .build();
    }

    private List<String> loadValidCategories() {
        return categoryService.findAll().stream()
                .map(Category::getName)
                .filter(Objects::nonNull)
                .map(String::trim)
                .filter(name -> !name.isEmpty())
                .distinct()
                .toList();
    }

    private static String formatReply(String aiReply, List<String> labels, long matchingCount, boolean usedAi) {
        String countSentence = matchingCount == 1
                ? "1 matching product found."
                : matchingCount + " matching products found.";

        if (usedAi && aiReply != null && !aiReply.isBlank()) {
            return aiReply.trim() + " (" + countSentence + ")";
        }
        if (labels.isEmpty()) {
            return "Showing all catalog products without filter restrictions. (" + countSentence + ")";
        }
        return "Prepared catalog filters (" + String.join(", ", labels) + "). " + countSentence;
    }
}
