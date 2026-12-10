package com.example.ecom.product.assistant.service;

import com.example.ecom.common.utils.Utils;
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
            "instead", "make", "it", "tk", "taka", "bdt",
            "buy", "something", "anything", "stuff", "things", "check", "browse", "one", "ones", "underneath",
            "there", "such", "does", "do", "did", "have", "has", "had", "can", "could", "would", "should", "will",
            "what", "which", "who", "where", "when", "why", "how", "about", "tell", "explain", "answer", "question",
            "ask", "sell", "selling", "carry", "offer", "stocking", "exist", "exists", "occasion", "occasions",
            "festive", "festival", "season", "seasonal", "holiday", "holidays", "party", "wedding", "eid", "puja",
            "christmas", "gift", "gifting", "present", "presents", "casual", "formal", "everyday", "wear", "wearing",
            "use", "suitable", "perfect", "ideal", "recommendation", "recommendations", "options", "option",
            "kind", "like", "similar", "this", "these", "those", "actually", "really"
    );

    private static final Pattern GREETING_PATTERN = Pattern.compile(
            "^\\s*(hi|hello|hey|help|greetings|how are you)[!?.\\s]*$",
            Pattern.CASE_INSENSITIVE
    );

    private static final Pattern AVAILABILITY_QUESTION_PATTERN = Pattern.compile(
            "\\b(is\\s+there|are\\s+there|do\\s+you\\s+(have|sell|carry|offer)|got\\s+any|such\\s+a\\s+product)\\b",
            Pattern.CASE_INSENSITIVE
    );

    private static final Pattern POLICY_QUESTION_PATTERN = Pattern.compile(
            "\\b(return|refund|policy|policies|shipping|delivery(?:\\s+(?:fee|time|long|take|cost|charge|work|status))?|payment|bkash|cash\\s+on\\s+delivery|cod|track(?:ing)?\\s+(?:my\\s+|an?\\s+)?order|warranty|contact\\s+support|customer\\s+care)\\b",
            Pattern.CASE_INSENSITIVE
    );

    private FallbackFilterParser() {
    }

    static ParsedFilterSuggestion parse(
            String userMessage,
            List<String> validCategories,
            ProductFilterOptions currentFilters
    ) {
        return parse(userMessage, validCategories, List.of(), List.of(), currentFilters);
    }

    static ParsedFilterSuggestion parse(
            String userMessage,
            List<String> validCategories,
            List<String> catalogSummary,
            List<String> faqEntries,
            ProductFilterOptions currentFilters
    ) {
        if (GREETING_PATTERN.matcher(userMessage).matches()) {
            String cats = validCategories == null || validCategories.isEmpty()
                    ? "our products"
                    : String.join(", ", validCategories);
            return new ParsedFilterSuggestion(
                    null,
                    "Hi! Ask me about products for an occasion, product availability, store FAQs, or tell me what filters you want across " + cats + ".",
                    false
            );
        }

        if (RESET_PATTERN.matcher(userMessage).find()) {
            return new ParsedFilterSuggestion(
                    ProductFilterOptions.builder().build(),
                    "Reset all filters to show all catalog products.",
                    true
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

        boolean hasExplicitProductFilterSignals = price.minPrice() != null
                || price.maxPrice() != null
                || minRating != null
                || inStock != null
                || sort != null
                || matchedCategory != null;

        if (!hasExplicitProductFilterSignals && POLICY_QUESTION_PATTERN.matcher(lower).find()
                && !lower.contains("show ") && !lower.contains("filter")) {
            String faqReply = findBestFaqAnswer(lower, faqEntries);
            return new ParsedFilterSuggestion(null, faqReply, false);
        }

        String extractedSearch = extractSearchKeywords(workingText);

        boolean asksAvailability = AVAILABILITY_QUESTION_PATTERN.matcher(lower).find();
        if (asksAvailability && catalogSummary != null && !catalogSummary.isEmpty()
                && extractedSearch != null && matchedCategory == null) {
            List<String> matchingItems = findCatalogMatches(extractedSearch, catalogSummary);
            if (matchingItems.isEmpty()) {
                String cats = validCategories == null || validCategories.isEmpty()
                        ? "various categories"
                        : String.join(", ", validCategories);
                return new ParsedFilterSuggestion(
                        null,
                        "I couldn't find active products matching \"" + extractedSearch + "\" right now. You can explore our available categories (" + cats + ") or ask about another item.",
                        false
                );
            }
        }

        ProductFilterOptions options = mergeRefinement(
                lower, currentFilters, extractedSearch, matchedCategory, sort,
                price.minPrice(), price.maxPrice(), minRating, inStock
        );

        String advisoryReply = buildFallbackAdvisoryReply(lower, extractedSearch, matchedCategory, catalogSummary);
        return new ParsedFilterSuggestion(options, advisoryReply, true);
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
                tokens.add(Utils.singularizeWord(token));
            }
        }
        return tokens.isEmpty() ? null : String.join(" ", tokens);
    }

    private static List<String> findCatalogMatches(String keywordQuery, List<String> catalogSummary) {
        if (keywordQuery == null || keywordQuery.isBlank() || catalogSummary == null) {
            return List.of();
        }
        String[] tokens = keywordQuery.toLowerCase(Locale.ROOT).split("\\s+");
        List<String> matches = new ArrayList<>();
        for (String entry : catalogSummary) {
            String lowerEntry = entry.toLowerCase(Locale.ROOT);
            boolean matchedAll = true;
            for (String token : tokens) {
                if (!token.isEmpty() && !lowerEntry.contains(token)) {
                    matchedAll = false;
                    break;
                }
            }
            if (matchedAll) {
                matches.add(entry);
            }
        }
        return matches;
    }

    private static String buildFallbackAdvisoryReply(
            String lower,
            String extractedSearch,
            String matchedCategory,
            List<String> catalogSummary
    ) {
        boolean isQuestionOrOccasion = AVAILABILITY_QUESTION_PATTERN.matcher(lower).find()
                || lower.contains("festive")
                || lower.contains("season")
                || lower.contains("occasion")
                || lower.contains("gift")
                || lower.endsWith("?");
        if (!isQuestionOrOccasion) {
            return null;
        }
        List<String> matches = extractedSearch != null ? findCatalogMatches(extractedSearch, catalogSummary) : List.of();
        if (!matches.isEmpty()) {
            String highlighted = matches.stream().limit(2)
                    .map(entry -> entry.contains(" - ") ? entry.substring(0, entry.indexOf(" - ")) : entry)
                    .reduce((a, b) -> a + "; " + b)
                    .orElse("");
            return "Yes! Here are matching options I found: " + highlighted + ".";
        }
        if (matchedCategory != null) {
            return "Filtered " + matchedCategory + " items that fit what you're looking for.";
        }
        if (extractedSearch != null) {
            return "Here are catalog items matching \"" + extractedSearch + "\".";
        }
        return null;
    }

    private static String findBestFaqAnswer(String lower, List<String> faqEntries) {
        if (faqEntries != null && !faqEntries.isEmpty()) {
            int bestScore = 0;
            String bestFaq = null;
            for (String entry : faqEntries) {
                String lowerEntry = entry.toLowerCase(Locale.ROOT);
                int score = 0;
                for (String token : lower.replaceAll("[^a-z0-9\\s]", " ").split("\\s+")) {
                    if (token.length() >= 4 && !STOP_WORDS.contains(token) && lowerEntry.contains(token)) {
                        score++;
                    }
                }
                if (score > bestScore) {
                    bestScore = score;
                    bestFaq = entry;
                }
            }
            if (bestFaq != null && bestScore > 0) {
                int arrowIdx = bestFaq.indexOf("-> A:");
                if (arrowIdx != -1) {
                    return bestFaq.substring(arrowIdx + 5).trim();
                }
                return bestFaq;
            }
        }
        if (lower.contains("payment") || lower.contains("bkash") || lower.contains("cash on delivery") || lower.contains("cod")) {
            return "We support Cash on Delivery and bKash payments during checkout.";
        }
        if (lower.contains("track") || lower.contains("delivery") || lower.contains("shipping")) {
            return "Once your order is shipped, open your Order Details page to see live delivery map tracking and route ETAs.";
        }
        if (lower.contains("return") || lower.contains("refund")) {
            return "Eligible orders can be returned or refunded through order support—open your order details and click Message Aspire Care for help.";
        }
        return "For order help, open your order page and click Message Aspire Care or visit our FAQs page.";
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
