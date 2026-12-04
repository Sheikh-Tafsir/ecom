package com.example.ecom.product.assistant.service;

import com.example.ecom.product.assistant.config.GeminiConfigProperties;
import com.example.ecom.product.assistant.dto.ProductFilterOptions;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
            ProductFilterOptions currentFilters
    ) {
        String apiKey = resolveSetting(geminiConfig.getApiKey(), "GEMINI_API_KEY", null);
        if (apiKey == null) {
            return Optional.empty();
        }

        try {
            String url = resolveEndpointUrl();
            Map<String, Object> requestBody = buildRequestBody(userMessage, validCategories, currentFilters);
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
            ProductFilterOptions currentFilters
    ) throws JsonProcessingException {
        String categoriesText = validCategories.isEmpty() ? "(none)" : String.join(", ", validCategories);
        String currentFiltersJson = currentFilters == null
                ? "none"
                : objectMapper.writeValueAsString(currentFilters);

        String systemPrompt = """
                You are a Product Filter Assistant for an e-commerce store whose prices are in BDT (৳).
                Translate the customer's natural-language request into exact filter parameters for the catalog search API.
                Rules:
                1. "category" MUST be either null or one exact string from this list: [%s].
                2. "sort" MUST be either null or one exact value from:
                   - "createdAt,DESC" (newest arrivals)
                   - "createdAt,ASC" (oldest first)
                   - "price,ASC" (cheapest / price low to high)
                   - "price,DESC" (most expensive / price high to low)
                   - "rating,DESC" (highest rated / top reviewed)
                   - "name,ASC" (alphabetical A-Z)
                3. "search" should be concise product keyword(s) (not filler words or price phrases), or null if browsing by category/filters alone.
                4. "minPrice" and "maxPrice" are non-negative numbers in BDT (৳), or null.
                5. "minRating" is between 1.0 and 5.0, or null.
                6. "inStock" is true only when the user specifically wants available / in-stock items, otherwise null.
                7. If current filters are provided and the user gives a refinement (e.g., "under 2000", "sort by rating", "only in stock"), keep relevant active filters unless contradicted or replaced.
                8. If the user asks to reset/clear/show all products, set all filter fields to null.
                9. Never invent specific product names, brands, or stock counts in "reply". Keep "reply" to 1-2 short, helpful sentences.
                """.formatted(categoriesText);

        String userPrompt = "Current filters: " + currentFiltersJson + "\nCustomer request: " + userMessage;

        Map<String, Object> schemaProperties = new LinkedHashMap<>();
        schemaProperties.put("reply", Map.of("type", "STRING"));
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
                "required", List.of("reply", "search", "category", "sort", "minPrice", "maxPrice", "minRating", "inStock")
        );

        Map<String, Object> generationConfig = new LinkedHashMap<>();
        generationConfig.put("temperature", 0.1);
        generationConfig.put("responseMimeType", "application/json");
        generationConfig.put("responseSchema", responseSchema);

        return Map.of(
                "systemInstruction", Map.of("parts", List.of(Map.of("text", systemPrompt))),
                "contents", List.of(Map.of("role", "user", "parts", List.of(Map.of("text", userPrompt)))),
                "generationConfig", generationConfig
        );
    }

    private Optional<ParsedFilterSuggestion> parseResponseEnvelope(String rawResponse) throws JsonProcessingException {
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

        String jsonText = stripCodeFences(parts.get(0).path("text").asText(""));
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

        return Optional.of(new ParsedFilterSuggestion(options, readNullableText(payload, "reply")));
    }

    private static String readNullableText(JsonNode node, String field) {
        JsonNode value = node.path(field);
        if (value.isMissingNode() || value.isNull()) {
            return null;
        }
        return trimToNull(value.asText());
    }

    private static BigDecimal readNullableDecimal(JsonNode node, String field) {
        JsonNode value = node.path(field);
        if (value.isMissingNode() || value.isNull()) {
            return null;
        }
        if (value.isNumber()) {
            return value.decimalValue();
        }
        String text = trimToNull(value.asText());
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
