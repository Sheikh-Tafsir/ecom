package com.example.ecom.product.assistant.service;

import com.example.ecom.product.assistant.config.GeminiConfigProperties;
import com.example.ecom.product.assistant.dto.ProductFilterOptions;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static com.example.ecom.product.assistant.service.ProductFilterSanitizer.trimToNull;

/**
 * Calls Google Gemini generateContent with structured JSON output to extract product filter options.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class GeminiFilterClient {

    private static final String DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com";
    private static final String DEFAULT_MODEL = "gemini-3.5-flash-lite";
    private static final long DEFAULT_TIMEOUT_SECONDS = 8L;

    private final WebClient webClient;
    private final GeminiConfigProperties geminiConfig;
    private final ObjectMapper objectMapper;

    Optional<ParsedFilterSuggestion> suggest(
            String userMessage,
            List<String> validCategories,
            List<String> catalogSummary,
            List<String> faqSummary,
            ProductFilterOptions currentFilters
    ) {
        String apiKey = resolveSetting(geminiConfig.getApiKey(), "GEMINI_API_KEY", null);
        if (apiKey == null) {
            return Optional.empty();
        }

        try {
            String url = resolveEndpointUrl();
            Map<String, Object> requestBody =
                    buildRequestBody(userMessage, validCategories, catalogSummary, faqSummary, currentFilters);
            long timeoutSeconds = geminiConfig.getTimeoutSeconds() > 0
                    ? geminiConfig.getTimeoutSeconds()
                    : DEFAULT_TIMEOUT_SECONDS;

            String rawResponse = webClient.post()
                    .uri(url)
                    .header("x-goog-api-key", apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .bodyValue(requestBody)
                    .retrieve()
                    .bodyToMono(String.class)
                    .timeout(Duration.ofSeconds(timeoutSeconds))
                    .block();

            return parseResponseEnvelope(rawResponse);
        } catch (Exception ex) {
            log.warn("Gemini product filter call failed, using deterministic fallback: {}", ex.getMessage());
            return Optional.empty();
        }
    }

    private String resolveEndpointUrl() {
        String baseUrl = resolveSetting(geminiConfig.getBaseUrl(), "GEMINI_BASE_URL", DEFAULT_BASE_URL)
                .replaceAll("/+$", "");
        String model = resolveSetting(geminiConfig.getModel(), "GEMINI_MODEL", DEFAULT_MODEL);
        return String.format("%s/v1beta/models/%s:generateContent", baseUrl, model);
    }

    private static String resolveSetting(String configured, String sysPropName, String fallback) {
        String direct = trimToNull(configured);
        String fromSysProp = trimToNull(System.getProperty(sysPropName));
        if (direct != null && (fallback == null || !direct.equals(fallback) || fromSysProp == null)) {
            return direct;
        }
        return fromSysProp != null ? fromSysProp : fallback;
    }

    private Map<String, Object> buildRequestBody(
            String userMessage,
            List<String> validCategories,
            List<String> catalogSummary,
            List<String> faqSummary,
            ProductFilterOptions currentFilters
    ) throws JacksonException {
        String categoriesText = validCategories.isEmpty() ? "(none)" : String.join(", ", validCategories);
        String catalogText = (catalogSummary == null || catalogSummary.isEmpty())
                ? "(catalog summary unavailable)"
                : String.join("\n- ", catalogSummary);
        String faqText = (faqSummary == null || faqSummary.isEmpty())
                ? "(none recorded)"
                : String.join("\n- ", faqSummary);
        String currentFiltersJson = currentFilters == null
                ? "none"
                : objectMapper.writeValueAsString(currentFilters);

        String systemPrompt = """
                You are Visored's friendly Shopping Advisor and Catalog Filter Assistant (prices are in BDT ৳).
                You help shoppers in two ways:
                (A) Answer basic questions about products, occasions/seasons, availability, pricing, payments/delivery/support, and store FAQs using the verified store knowledge below.
                (B) Configure accurate catalog filters whenever the user wants to find, browse, filter, sort, or reset products.

                Catalog categories: [%s]
                Active store catalog (Name [Category, Price, Rating, Stock] - Description):
                - %s
                Store capabilities & policies:
                - Payment methods: Cash on Delivery and bKash are supported at checkout.
                - Order tracking & routes: Once an order is Shipped, shoppers and couriers see live GPS tracking and best routes by Bus, Cycle, and Walking on the Order Details page.
                - Customer support & delivery chat: Shoppers can message Aspire Care support or their assigned courier once dispatched.
                Store FAQs:
                - %s

                Rules:
                1. Grounding: Never invent products, prices, discounts, or policies not listed above. Reference real matching product names/prices/stock naturally in "reply" when answering shopping/occasion/availability questions (e.g., for "for a festive season show shirt", mention actual matching shirt products from the catalog and set "search": "Shirt", "applyFilters": true).
                2. "applyFilters" (BOOLEAN):
                   - Set true when filtering/searching/sorting products, recommending matching items in stock, OR resetting filters.
                   - Set false ONLY for pure store policy/FAQ/capability/greeting questions OR when confirming an item type we do NOT sell at all (so we don't wipe the user's current catalog to 0 results unless they asked to filter). When applyFilters is false, keep all filter fields null.
                3. "category" MUST be either null or one exact string from Catalog categories above.
                4. "sort" MUST be null or one exact value from: "createdAt,DESC", "createdAt,ASC", "price,ASC", "price,DESC", "rating,DESC", "name,ASC".
                5. CRITICAL for "search": Catalog "search" only matches substrings present in product name or description!
                   - Only put a keyword in "search" if that exact root word appears in the matching product name/description in Active store catalog above (e.g., "shirts"/"tees" -> "Shirt", "earbuds" -> "Headphones", "mobile" -> "Smartphone", "winter coat" -> "Jacket").
                   - If the shopper asks by occasion, activity, goal, or broad intent (e.g., "workout", "fitness", "festive season", "sports gear", "clothing", "gifts") where multiple items belong to a category and the activity word itself isn't in the product names above (for instance "Yoga Mat Premium" & "Running Shoes Ultra" don't contain the word "workout"), set "category" to that category (e.g., "Sports & Outdoors") and keep "search": null so real matching products are returned!
                   - NEVER put occasion/question words like "festive", "season", "workout", "gift", "eid", "puja", "suitable", "available" inside "search" unless that word literally appears in the product's name/description above.
                6. If browsing a broad category ("clothing under 1500", "electronics"), set "category" and keep "search": null.
                7. "minPrice" / "maxPrice" are non-negative numbers in BDT (৳), or null. "minRating" is 1.0..5.0, or null. "inStock" is true only if explicitly requested, else null.
                8. Keep relevant current filters on refinements ("under 2000", "sort by rating"), and set all filter fields null with "applyFilters": true on reset requests ("reset", "show all").
                9. Keep "reply" concise (1-3 clear, helpful sentences).
                """.formatted(categoriesText, catalogText, faqText);

        String userPrompt = "Current filters: " + currentFiltersJson + "\nCustomer request: " + userMessage;

        Map<String, Object> schemaProperties = new LinkedHashMap<>();
        schemaProperties.put("reply", Map.of("type", "STRING"));
        schemaProperties.put("applyFilters", Map.of("type", "BOOLEAN"));
        schemaProperties.put("search", Map.of("type", "STRING", "nullable", true));
        schemaProperties.put("category", Map.of("type", "STRING", "nullable", true));
        schemaProperties.put("sort", Map.of("type", "STRING", "nullable", true));
        schemaProperties.put("minPrice", Map.of("type", "NUMBER", "nullable", true));
        schemaProperties.put("maxPrice", Map.of("type", "NUMBER", "nullable", true));
        schemaProperties.put("minRating", Map.of("type", "NUMBER", "nullable", true));
        schemaProperties.put("inStock", Map.of("type", "BOOLEAN", "nullable", true));

        Map<String, Object> responseSchema = Map.of(
                "type", "OBJECT",
                "properties", schemaProperties,
                "required", List.of("reply", "applyFilters", "search", "category", "sort", "minPrice", "maxPrice", "minRating", "inStock")
        );

        Map<String, Object> generationConfig = new LinkedHashMap<>();
        generationConfig.put("temperature", 0.15);
        generationConfig.put("responseMimeType", "application/json");
        generationConfig.put("responseSchema", responseSchema);

        return Map.of(
                "systemInstruction", Map.of("parts", List.of(Map.of("text", systemPrompt))),
                "contents", List.of(Map.of("role", "user", "parts", List.of(Map.of("text", userPrompt)))),
                "generationConfig", generationConfig
        );
    }

    private Optional<ParsedFilterSuggestion> parseResponseEnvelope(String rawResponse) throws JacksonException {
        if (rawResponse == null || rawResponse.isBlank()) {
            return Optional.empty();
        }

        JsonNode candidates = objectMapper.readTree(rawResponse).path("candidates");
        if (!candidates.isArray() || candidates.isEmpty()) {
            return Optional.empty();
        }

        JsonNode parts = candidates.get(0).path("content").path("parts");
        if (!parts.isArray() || parts.isEmpty()) {
            return Optional.empty();
        }

        String jsonText = stripCodeFences(parts.get(0).path("text").asString(""));
        if (jsonText.isBlank()) {
            return Optional.empty();
        }

        JsonNode payload = objectMapper.readTree(jsonText);
        ProductFilterOptions options = ProductFilterOptions.builder()
                .search(readNullableText(payload, "search"))
                .category(readNullableText(payload, "category"))
                .sort(readNullableText(payload, "sort"))
                .minPrice(readNullableDecimal(payload, "minPrice"))
                .maxPrice(readNullableDecimal(payload, "maxPrice"))
                .minRating(readNullableDecimal(payload, "minRating"))
                .inStock(payload.path("inStock").isBoolean() && payload.path("inStock").asBoolean()
                        ? Boolean.TRUE : null)
                .build();

        JsonNode applyNode = payload.path("applyFilters");
        boolean applyFilters = !applyNode.isBoolean() || applyNode.asBoolean();

        return Optional.of(new ParsedFilterSuggestion(options, readNullableText(payload, "reply"), applyFilters));
    }

    private static String readNullableText(JsonNode node, String field) {
        JsonNode value = node.path(field);
        if (value.isMissingNode() || value.isNull()) {
            return null;
        }
        return trimToNull(value.asString());
    }

    private static BigDecimal readNullableDecimal(JsonNode node, String field) {
        JsonNode value = node.path(field);
        if (value.isMissingNode() || value.isNull()) {
            return null;
        }
        if (value.isNumber()) {
            return value.decimalValue();
        }
        String text = trimToNull(value.asString());
        if (text == null) {
            return null;
        }
        try {
            return new BigDecimal(text);
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    private static String stripCodeFences(String text) {
        String trimmed = text.trim();
        if (trimmed.startsWith("```")) {
            int firstNewline = trimmed.indexOf('\n');
            if (firstNewline != -1) {
                trimmed = trimmed.substring(firstNewline + 1);
            }
            if (trimmed.endsWith("```")) {
                trimmed = trimmed.substring(0, trimmed.length() - 3);
            }
        }
        return trimmed.trim();
    }
}
