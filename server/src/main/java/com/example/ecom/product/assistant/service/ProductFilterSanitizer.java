package com.example.ecom.product.assistant.service;

import com.example.ecom.product.assistant.dto.ProductFilterOptions;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Validates AI/parser-suggested product filter options against store allowlists and formats UI labels.
 */
final class ProductFilterSanitizer {

    private static final int MAX_SEARCH_LENGTH = 100;
    private static final BigDecimal MAX_RATING = new BigDecimal("5.0");

    private static final Set<String> ALLOWED_SORTS = Set.of(
            "createdAt,DESC",
            "createdAt,ASC",
            "price,ASC",
            "price,DESC",
            "rating,DESC",
            "name,ASC"
    );

    private static final Map<String, String> SORT_LABELS = Map.of(
            "createdAt,DESC", "Sort: Newest",
            "createdAt,ASC", "Sort: Oldest",
            "price,ASC", "Sort: Price Low to High",
            "price,DESC", "Sort: Price High to Low",
            "rating,DESC", "Sort: Highest Rated",
            "name,ASC", "Sort: Name A-Z"
    );

    private ProductFilterSanitizer() {
    }

    static ProductFilterOptions sanitize(ProductFilterOptions raw, List<String> validCategories) {
        if (raw == null) {
            return ProductFilterOptions.builder().build();
        }

        String search = trimToMaxLength(raw.getSearch(), MAX_SEARCH_LENGTH);
        String category = resolveCanonicalCategory(raw.getCategory(), validCategories);
        String sort = normalizeSort(raw.getSort());

        BigDecimal minPrice = normalizeNonNegative(raw.getMinPrice());
        BigDecimal maxPrice = normalizeNonNegative(raw.getMaxPrice());
        if (minPrice != null && maxPrice != null && minPrice.compareTo(maxPrice) > 0) {
            BigDecimal temp = minPrice;
            minPrice = maxPrice;
            maxPrice = temp;
        }

        BigDecimal minRating = clampRating(raw.getMinRating());
        Boolean inStock = Boolean.TRUE.equals(raw.getInStock()) ? Boolean.TRUE : null;

        return ProductFilterOptions.builder()
                .search(search)
                .category(category)
                .sort(sort)
                .minPrice(minPrice)
                .maxPrice(maxPrice)
                .minRating(minRating)
                .inStock(inStock)
                .build();
    }

    static List<String> buildAppliedLabels(ProductFilterOptions options) {
        List<String> labels = new ArrayList<>();
        if (options.getSearch() != null) {
            labels.add("Search: \"" + options.getSearch() + "\"");
        }
        if (options.getCategory() != null) {
            labels.add("Category: " + options.getCategory());
        }
        if (options.getMinPrice() != null && options.getMaxPrice() != null) {
            labels.add("Price: ৳" + formatNumber(options.getMinPrice())
                    + " - ৳" + formatNumber(options.getMaxPrice()));
        } else if (options.getMinPrice() != null) {
            labels.add("Min Price: ৳" + formatNumber(options.getMinPrice()));
        } else if (options.getMaxPrice() != null) {
            labels.add("Max Price: ৳" + formatNumber(options.getMaxPrice()));
        }
        if (options.getMinRating() != null) {
            labels.add("Rating: " + formatNumber(options.getMinRating()) + "+ ★");
        }
        if (Boolean.TRUE.equals(options.getInStock())) {
            labels.add("In Stock Only");
        }
        if (options.getSort() != null && SORT_LABELS.containsKey(options.getSort())) {
            labels.add(SORT_LABELS.get(options.getSort()));
        }
        return List.copyOf(labels);
    }

    static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static String trimToMaxLength(String value, int maxLength) {
        String trimmed = trimToNull(value);
        if (trimmed == null || trimmed.length() <= maxLength) {
            return trimmed;
        }
        return trimmed.substring(0, maxLength).trim();
    }

    private static String resolveCanonicalCategory(String requested, List<String> validCategories) {
        String trimmed = trimToNull(requested);
        if (trimmed == null) {
            return null;
        }
        for (String category : validCategories) {
            if (category.equalsIgnoreCase(trimmed)) {
                return category;
            }
        }
        return null;
    }

    private static String normalizeSort(String rawSort) {
        String trimmed = trimToNull(rawSort);
        return (trimmed != null && ALLOWED_SORTS.contains(trimmed)) ? trimmed : null;
    }

    private static BigDecimal normalizeNonNegative(BigDecimal value) {
        if (value == null) {
            return null;
        }
        return value.compareTo(BigDecimal.ZERO) < 0 ? BigDecimal.ZERO : value;
    }

    private static BigDecimal clampRating(BigDecimal rawRating) {
        if (rawRating == null || rawRating.compareTo(BigDecimal.ZERO) <= 0) {
            return null;
        }
        if (rawRating.compareTo(MAX_RATING) > 0) {
            return MAX_RATING;
        }
        return rawRating.setScale(1, RoundingMode.HALF_UP);
    }

    private static String formatNumber(BigDecimal value) {
        return value.stripTrailingZeros().toPlainString();
    }
}
