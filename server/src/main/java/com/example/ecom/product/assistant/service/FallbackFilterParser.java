package com.example.ecom.product.assistant.service;

import com.example.ecom.product.assistant.dto.ProductFilterOptions;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Deterministic rule-based parser used when no Gemini API key is configured or the AI call fails.
 */
final class FallbackFilterParser {

    private static final Pattern RESET_PATTERN = Pattern.compile(
            "\\b(reset|clear(?:\\s+all)?|remove\\s+filters|start\\s+over|show\\s+all|all\\s+products)\\b",
            Pattern.CASE_INSENSITIVE
    );

    private static final Pattern BETWEEN_PRICE_PATTERN = Pattern.compile(
            "(?:between|from)\\s*(?:৳|\\$|tk|taka|bdt)?\\s*(\\d+(?:\\.\\d+)?)\\s*(?:and|to|-)\\s*(?:৳|\\$|tk|taka|bdt)?\\s*(\\d+(?:\\.\\d+)?)",
            Pattern.CASE_INSENSITIVE
    );

    private static final Pattern MAX_PRICE_PATTERN = Pattern.compile(
            "(?:under|below|less\\s+than|max(?:imum)?|up\\s+to|within|budget(?:\\s+of|\\s+is)?)\\s*(?:৳|\\$|tk|taka|bdt)?\\s*(\\d+(?:\\.\\d+)?)\\s*(?:৳|\\$|tk|taka|bdt)?",
            Pattern.CASE_INSENSITIVE
    );

    private static final Pattern MIN_PRICE_PATTERN = Pattern.compile(
            "(?:over|above|more\\s+than|at\\s+least|min(?:imum)?|starting\\s+(?:at|from))\\s*(?:৳|\\$|tk|taka|bdt)?\\s*(\\d+(?:\\.\\d+)?)\\s*(?:৳|\\$|tk|taka|bdt)?",
            Pattern.CASE_INSENSITIVE
    );

    private static final Pattern CURRENCY_AMOUNT_PATTERN = Pattern.compile(
            "(?:(?:৳|tk|taka|bdt|\\$)\\s*(\\d+(?:\\.\\d+)?)|(\\d+(?:\\.\\d+)?)\\s*(?:৳|tk|taka|bdt|\\$))",
            Pattern.CASE_INSENSITIVE
    );

    private static final Pattern RATING_BEFORE_STAR_PATTERN = Pattern.compile(
            "(\\d(?:\\.\\d)?)\\s*(?:\\+|or\\s+higher|or\\s+more|and\\s+above)?\\s*(?:stars?|rating)",
            Pattern.CASE_INSENSITIVE
    );

    private static final Pattern RATING_AFTER_WORD_PATTERN = Pattern.compile(
            "(?:rated|rating)\\s*(?:of|above|over|at\\s+least|>=)?\\s*(\\d(?:\\.\\d)?)(?:\\+)?",
            Pattern.CASE_INSENSITIVE
    );

    private static final Pattern IN_STOCK_PATTERN = Pattern.compile(
            "\\b(in\\s+stock|available\\s+now|ready\\s+stock|only\\s+available|in-stock)\\b",
            Pattern.CASE_INSENSITIVE
    );

    private static final Set<String> STOP_WORDS = Set.of(
            "i", "me", "my", "we", "you", "want", "need", "find", "show", "get", "give",
            "looking", "for", "search", "suggest", "recommend", "please", "any", "some",
            "product", "products", "item", "items", "with", "without", "the", "a", "an",
            "and", "or", "in", "on", "of", "to", "from", "by", "at", "that", "are", "is",
            "good", "best", "nice", "cheap", "cheaper", "cheapest", "affordable", "budget",
            "expensive", "luxury", "premium", "lowest", "highest", "low", "high",
            "price", "priced", "under", "below", "over", "above", "less", "more", "than",
            "between", "max", "maximum", "min", "minimum", "up", "within", "starting",
            "sort", "sorted", "order", "ordered", "newest", "latest", "recent", "oldest",
            "popular", "rated", "rating", "top", "star", "stars", "higher", "only",
            "stock", "available", "ready", "now", "category", "categories", "also",
            "instead", "make", "it", "tk", "taka", "bdt"
    );

    private FallbackFilterParser() {
    }

    static ParsedFilterSuggestion parse(
            String userMessage,
            List<String> validCategories,
            ProductFilterOptions currentFilters
    ) {
        if (RESET_PATTERN.matcher(userMessage).find()) {
            return new ParsedFilterSuggestion(
                    ProductFilterOptions.builder().build(),
                    "Reset all filters to show all catalog products."
            );
        }

        String lower = userMessage.toLowerCase(Locale.ROOT);
        String workingText = userMessage;

        PriceExtraction price = extractPrices(workingText);
        workingText = price.remainingText();

        RatingExtraction rating = extractRating(workingText);
        workingText = rating.remainingText();

        Boolean inStock = null;
        Matcher inStockMatcher = IN_STOCK_PATTERN.matcher(workingText);
        if (inStockMatcher.find()) {
            inStock = Boolean.TRUE;
            workingText = inStockMatcher.replaceAll(" ");
        }

        BigDecimal minRating = rating.minRating();
        String sort = detectSort(lower, minRating == null);
        if (minRating == null && isTopRatedPhrase(lower)) {
            minRating = new BigDecimal("4.0");
        }

        String matchedCategory = matchCategory(lower, validCategories);
        if (matchedCategory != null) {
            workingText = workingText.replaceAll("(?i)" + Pattern.quote(matchedCategory), " ");
        }

        String extractedSearch = extractSearchKeywords(workingText);
        ProductFilterOptions options = mergeRefinement(
                lower, currentFilters, extractedSearch, matchedCategory, sort,
                price.minPrice(), price.maxPrice(), minRating, inStock
        );

        return new ParsedFilterSuggestion(options, null);
    }

    private static PriceExtraction extractPrices(String text) {
        BigDecimal minPrice = null;
        BigDecimal maxPrice = null;

        Matcher between = BETWEEN_PRICE_PATTERN.matcher(text);
        if (between.find()) {
            return new PriceExtraction(
                    parseDecimal(between.group(1)),
                    parseDecimal(between.group(2)),
                    between.replaceAll(" ")
            );
        }

        Matcher max = MAX_PRICE_PATTERN.matcher(text);
        if (max.find()) {
            maxPrice = parseDecimal(max.group(1));
            text = max.replaceAll(" ");
        }

        Matcher min = MIN_PRICE_PATTERN.matcher(text);
        if (min.find()) {
            minPrice = parseDecimal(min.group(1));
            text = min.replaceAll(" ");
        }

        if (minPrice == null && maxPrice == null) {
            Matcher currency = CURRENCY_AMOUNT_PATTERN.matcher(text);
            if (currency.find()) {
                String amount = currency.group(1) != null ? currency.group(1) : currency.group(2);
                maxPrice = parseDecimal(amount);
                text = currency.replaceAll(" ");
            }
        }

        return new PriceExtraction(minPrice, maxPrice, text);
    }

    private static RatingExtraction extractRating(String text) {
        Matcher beforeStar = RATING_BEFORE_STAR_PATTERN.matcher(text);
        if (beforeStar.find()) {
            return new RatingExtraction(parseDecimal(beforeStar.group(1)), beforeStar.replaceAll(" "));
        }

        Matcher afterWord = RATING_AFTER_WORD_PATTERN.matcher(text);
        if (afterWord.find()) {
            return new RatingExtraction(parseDecimal(afterWord.group(1)), afterWord.replaceAll(" "));
        }

        return new RatingExtraction(null, text);
    }

    private static ProductFilterOptions mergeRefinement(
            String lower,
            ProductFilterOptions currentFilters,
            String search,
            String category,
            String sort,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            BigDecimal minRating,
            Boolean inStock
    ) {
        boolean hasNewPrimaryIntent = search != null || category != null;
        boolean inheritExisting = currentFilters != null && (
                lower.contains("instead")
                        || lower.contains("also")
                        || lower.contains("make it")
                        || !hasNewPrimaryIntent
        );

        if (!inheritExisting) {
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

        return ProductFilterOptions.builder()
                .search(search != null ? search : currentFilters.getSearch())
                .category(category != null ? category : currentFilters.getCategory())
                .sort(sort != null ? sort : currentFilters.getSort())
                .minPrice(minPrice != null ? minPrice : currentFilters.getMinPrice())
                .maxPrice(maxPrice != null ? maxPrice : currentFilters.getMaxPrice())
                .minRating(minRating != null ? minRating : currentFilters.getMinRating())
                .inStock(inStock != null ? inStock : currentFilters.getInStock())
                .build();
    }

    private static boolean isTopRatedPhrase(String lower) {
        return lower.contains("top rated")
                || lower.contains("best rated")
                || lower.contains("highest rated")
                || lower.contains("highly rated");
    }

    private static String detectSort(String lower, boolean allowBestShortcut) {
        if (lower.contains("cheapest") || lower.contains("lowest price") || lower.contains("low to high")
                || lower.contains("price asc")) {
            return "price,ASC";
        }
        if (lower.contains("most expensive") || lower.contains("highest price") || lower.contains("high to low")
                || lower.contains("price desc")) {
            return "price,DESC";
        }
        if (lower.contains("newest") || lower.contains("latest") || lower.contains("new arrivals")) {
            return "createdAt,DESC";
        }
        if (lower.contains("oldest")) {
            return "createdAt,ASC";
        }
        if (isTopRatedPhrase(lower) || (!allowBestShortcut && lower.contains("best"))) {
            return "rating,DESC";
        }
        if (lower.contains("a to z") || lower.contains("alphabetical")) {
            return "name,ASC";
        }
        return null;
    }

    private static String matchCategory(String lowerMessage, List<String> validCategories) {
        return validCategories.stream()
                .sorted(Comparator.comparingInt(String::length).reversed())
                .filter(cat -> {
                    String catLower = cat.toLowerCase(Locale.ROOT);
                    if (containsWordOrPhrase(lowerMessage, catLower)) {
                        return true;
                    }
                    String alternate = (catLower.endsWith("s") && catLower.length() > 3)
                            ? catLower.substring(0, catLower.length() - 1)
                            : catLower + "s";
                    return containsWordOrPhrase(lowerMessage, alternate);
                })
                .findFirst()
                .orElse(null);
    }

    private static boolean containsWordOrPhrase(String haystack, String needle) {
        Pattern pattern = Pattern.compile("(?<![a-z0-9])" + Pattern.quote(needle) + "(?![a-z0-9])", Pattern.CASE_INSENSITIVE);
        return pattern.matcher(haystack).find();
    }

    private static String extractSearchKeywords(String remainingText) {
        if (remainingText == null || remainingText.isBlank()) {
            return null;
        }
        String cleaned = remainingText.replaceAll("[^a-zA-Z0-9\\s-]", " ").trim();
        if (cleaned.isEmpty()) {
            return null;
        }
        List<String> tokens = new ArrayList<>();
        for (String token : cleaned.split("\\s+")) {
            String lowerToken = token.toLowerCase(Locale.ROOT);
            if (!lowerToken.isEmpty() && !STOP_WORDS.contains(lowerToken) && !lowerToken.matches("\\d+")) {
                tokens.add(token);
            }
        }
        return tokens.isEmpty() ? null : String.join(" ", tokens);
    }

    private static BigDecimal parseDecimal(String raw) {
        try {
            return new BigDecimal(raw);
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    private record PriceExtraction(BigDecimal minPrice, BigDecimal maxPrice, String remainingText) {
    }

    private record RatingExtraction(BigDecimal minRating, String remainingText) {
    }
}
