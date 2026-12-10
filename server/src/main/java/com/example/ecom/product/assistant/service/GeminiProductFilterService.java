package com.example.ecom.product.assistant.service;

import com.example.ecom.cms.faq.service.FaqService;
import com.example.ecom.product.assistant.dto.ProductFilterChatRequest;
import com.example.ecom.product.assistant.dto.ProductFilterChatResponse;
import com.example.ecom.product.assistant.dto.ProductFilterOptions;
import com.example.ecom.product.category.model.Category;
import com.example.ecom.product.category.service.CategoryService;
import com.example.ecom.product.product.service.ProductService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Objects;
import java.util.Optional;

@Service
public class GeminiProductFilterService {

    private final GeminiFilterClient geminiFilterClient;
    private final CategoryService categoryService;
    private final ProductService productService;
    @Nullable
    private final FaqService faqService;

    public GeminiProductFilterService(
            GeminiFilterClient geminiFilterClient,
            CategoryService categoryService,
            ProductService productService
    ) {
        this(geminiFilterClient, categoryService, productService, null);
    }

    @Autowired
    public GeminiProductFilterService(
            GeminiFilterClient geminiFilterClient,
            CategoryService categoryService,
            ProductService productService,
            @Nullable FaqService faqService
    ) {
        this.geminiFilterClient = geminiFilterClient;
        this.categoryService = categoryService;
        this.productService = productService;
        this.faqService = faqService;
    }

    /**
     * Answers product/store questions and converts natural-language intent into validated catalog filters.
     */
    public ProductFilterChatResponse suggestFilters(ProductFilterChatRequest request) {
        String userMessage = request.getMessage() == null ? "" : request.getMessage().trim();
        List<String> validCategories = loadValidCategories();
        List<String> catalogSummary = loadCatalogSummary();
        List<String> faqSummary = loadFaqSummary();
        ProductFilterOptions sanitizedCurrentFilters = request.getCurrentFilters() == null
                ? null
                : ProductFilterSanitizer.sanitize(request.getCurrentFilters(), validCategories);

        Optional<ParsedFilterSuggestion> aiSuggestion = geminiFilterClient.suggest(
                userMessage,
                validCategories,
                catalogSummary,
                faqSummary,
                sanitizedCurrentFilters
        );

        boolean usedAi = aiSuggestion.isPresent();
        ParsedFilterSuggestion parsed = aiSuggestion.orElseGet(
                () -> FallbackFilterParser.parse(
                        userMessage,
                        validCategories,
                        catalogSummary,
                        faqSummary,
                        sanitizedCurrentFilters
                )
        );

        if (!parsed.applyFilters()) {
            String qaReply = (parsed.reply() != null && !parsed.reply().isBlank())
                    ? parsed.reply().trim()
                    : "Let me know if you'd like to filter or browse any products in our store.";
            return ProductFilterChatResponse.builder()
                    .reply(qaReply)
                    .filters(null)
                    .appliedLabels(List.of())
                    .matchingCount(0L)
                    .usedAi(usedAi)
                    .applyFilters(false)
                    .build();
        }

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
                .applyFilters(true)
                .build();
    }

    private List<String> loadFaqSummary() {
        if (faqService == null) {
            return List.of();
        }
        return faqService.findAll().stream()
                .filter(Objects::nonNull)
                .limit(20)
                .map(faq -> "Q: " + safeText(faq.question()) + " -> A: " + safeText(faq.answer()))
                .toList();
    }

    private static String safeText(String value) {
        return value == null ? "" : value.trim().replaceAll("\\s+", " ");
    }

    private List<String> loadCatalogSummary() {
        List<String> summary = productService.getCatalogSummaryForAssistant();
        return summary == null ? List.of() : summary;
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

        if (aiReply != null && !aiReply.isBlank() && (usedAi || labels.isEmpty() || matchingCount >= 0)) {
            return aiReply.trim() + " (" + countSentence + ")";
        }
        if (labels.isEmpty()) {
            return "Showing all catalog products without filter restrictions. (" + countSentence + ")";
        }
        return "Prepared catalog filters (" + String.join(", ", labels) + "). " + countSentence;
    }
}
