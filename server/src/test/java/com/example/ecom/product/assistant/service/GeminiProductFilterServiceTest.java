package com.example.ecom.product.assistant.service;

import com.example.ecom.product.assistant.config.GeminiConfigProperties;
import com.example.ecom.product.assistant.dto.ProductFilterChatRequest;
import com.example.ecom.product.assistant.dto.ProductFilterChatResponse;
import com.example.ecom.product.assistant.dto.ProductFilterOptions;
import com.example.ecom.product.category.model.Category;
import com.example.ecom.product.category.service.CategoryService;
import com.example.ecom.product.product.service.ProductService;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.reactive.function.client.ClientRequest;
import org.springframework.web.reactive.function.client.ClientResponse;
import org.springframework.web.reactive.function.client.ExchangeFunction;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class GeminiProductFilterServiceTest {

    @Mock
    private CategoryService categoryService;

    @Mock
    private ProductService productService;

    private ObjectMapper objectMapper;
    private GeminiConfigProperties geminiConfig;

    @BeforeEach
    void setUp() {
        objectMapper = JsonMapper.builder().build();
        geminiConfig = new GeminiConfigProperties();
        geminiConfig.setBaseUrl("https://generativelanguage.googleapis.com");
        geminiConfig.setModel("gemini-3.5-flash-lite");
        geminiConfig.setTimeoutSeconds(5);

        Category electronics = new Category();
        electronics.setId(UUID.randomUUID());
        electronics.setName("Electronics");

        Category footwear = new Category();
        footwear.setId(UUID.randomUUID());
        footwear.setName("Footwear");

        when(categoryService.findAll()).thenReturn(List.of(electronics, footwear));
        when(productService.countMatchingProducts(any(ProductFilterOptions.class))).thenReturn(0L);
    }

    private GeminiProductFilterService createService(WebClient webClient) {
        GeminiFilterClient filterClient = new GeminiFilterClient(webClient, geminiConfig, objectMapper);
        return new GeminiProductFilterService(filterClient, categoryService, productService);
    }

    @Test
    @DisplayName("suggestFilters should call Gemini with x-goog-api-key header and sanitize returned options")
    void suggestFilters_withGeminiResponse_parsesAndSanitizesFilters() throws Exception {
        geminiConfig.setApiKey("test-gemini-key");

        AtomicReference<ClientRequest> capturedRequest = new AtomicReference<>();
        String innerJson = objectMapper.writeValueAsString(Map.of(
                "reply", "Filtered Electronics sorted lowest price first.",
                "search", "headphones",
                "category", "electronics",
                "sort", "price,ASC",
                "minPrice", 1000,
                "maxPrice", 500,
                "minRating", 6.5,
                "inStock", true
        ));
        String geminiEnvelope = objectMapper.writeValueAsString(Map.of(
                "candidates", List.of(Map.of(
                        "content", Map.of(
                                "parts", List.of(Map.of("text", innerJson))
                        )
                ))
        ));

        ExchangeFunction exchange = request -> {
            capturedRequest.set(request);
            return Mono.just(ClientResponse.create(HttpStatus.OK)
                    .header(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                    .body(geminiEnvelope)
                    .build());
        };

        GeminiProductFilterService service = createService(WebClient.builder().exchangeFunction(exchange).build());
        ProductFilterChatResponse response = service.suggestFilters(
                new ProductFilterChatRequest("cheap headphones in electronics", null)
        );

        assertNotNull(capturedRequest.get());
        assertEquals(
                "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
                capturedRequest.get().url().toString()
        );
        assertEquals("test-gemini-key", capturedRequest.get().headers().getFirst("x-goog-api-key"));
        assertTrue(response.isUsedAi());
        assertEquals("headphones", response.getFilters().getSearch());
        assertEquals("Electronics", response.getFilters().getCategory());
        assertEquals("price,ASC", response.getFilters().getSort());
        assertEquals(new BigDecimal("500"), response.getFilters().getMinPrice());
        assertEquals(new BigDecimal("1000"), response.getFilters().getMaxPrice());
        assertEquals(new BigDecimal("5.0"), response.getFilters().getMinRating());
        assertTrue(response.getFilters().getInStock());
        assertEquals(0L, response.getMatchingCount());
        assertFalse(response.getAppliedLabels().isEmpty());
        verify(productService).countMatchingProducts(any(ProductFilterOptions.class));
    }

    @Test
    @DisplayName("suggestFilters should drop unknown category and invalid sort from AI response")
    void suggestFilters_withInvalidAiCategoryAndSort_dropsDisallowedValues() throws Exception {
        geminiConfig.setApiKey("test-gemini-key");

        String innerJson = """
                {
                  "reply": "Applied requested filters.",
                  "search": "shoes",
                  "category": "NonExistentCategory",
                  "sort": "dropTable; --",
                  "minPrice": -10,
                  "maxPrice": null,
                  "minRating": 0,
                  "inStock": false
                }
                """;
        String geminiEnvelope = objectMapper.writeValueAsString(Map.of(
                "candidates", List.of(Map.of(
                        "content", Map.of(
                                "parts", List.of(Map.of("text", innerJson))
                        )
                ))
        ));

        ExchangeFunction exchange = request -> Mono.just(ClientResponse.create(HttpStatus.OK)
                .header(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .body(geminiEnvelope)
                .build());

        GeminiProductFilterService service = createService(WebClient.builder().exchangeFunction(exchange).build());
        ProductFilterChatResponse response = service.suggestFilters(
                new ProductFilterChatRequest("shoes", null)
        );

        assertEquals("shoes", response.getFilters().getSearch());
        assertNull(response.getFilters().getCategory());
        assertNull(response.getFilters().getSort());
        assertEquals(BigDecimal.ZERO, response.getFilters().getMinPrice());
        assertNull(response.getFilters().getMinRating());
        assertNull(response.getFilters().getInStock());
    }

    @Test
    @DisplayName("suggestFilters should use deterministic fallback when API key is missing")
    void suggestFilters_withoutApiKey_usesDeterministicFallback() {
        geminiConfig.setApiKey("");

        GeminiProductFilterService service = createService(WebClient.builder().build());
        ProductFilterChatResponse response = service.suggestFilters(
                new ProductFilterChatRequest("running footwear under 3500 with 4+ stars in stock cheapest", null)
        );

        assertFalse(response.isUsedAi());
        assertEquals("Footwear", response.getFilters().getCategory());
        assertEquals("running", response.getFilters().getSearch());
        assertEquals(new BigDecimal("3500"), response.getFilters().getMaxPrice());
        assertEquals(new BigDecimal("4.0"), response.getFilters().getMinRating());
        assertTrue(response.getFilters().getInStock());
        assertEquals("price,ASC", response.getFilters().getSort());
    }

    @Test
    @DisplayName("suggestFilters should fall back gracefully when Gemini API returns error status")
    void suggestFilters_onGeminiError_fallsBackWithoutThrowing() {
        geminiConfig.setApiKey("test-gemini-key");

        ExchangeFunction exchange = request -> Mono.just(ClientResponse.create(HttpStatus.TOO_MANY_REQUESTS)
                .header(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .body("{\"error\":\"rate limited\"}")
                .build());

        GeminiProductFilterService service = createService(WebClient.builder().exchangeFunction(exchange).build());
        ProductFilterChatResponse response = service.suggestFilters(
                new ProductFilterChatRequest("electronics sorted by highest rated", null)
        );

        assertFalse(response.isUsedAi());
        assertEquals("Electronics", response.getFilters().getCategory());
        assertEquals("rating,DESC", response.getFilters().getSort());
        assertEquals(new BigDecimal("4.0"), response.getFilters().getMinRating());
    }

    @Test
    @DisplayName("suggestFilters should support refinement and full reset in fallback mode")
    void suggestFilters_refinementAndReset_behaveAsExpected() {
        geminiConfig.setApiKey(null);
        GeminiProductFilterService service = createService(WebClient.builder().build());

        ProductFilterOptions existing = ProductFilterOptions.builder()
                .search("keyboard")
                .category("Electronics")
                .maxPrice(new BigDecimal("4000"))
                .build();

        ProductFilterChatResponse refined = service.suggestFilters(
                new ProductFilterChatRequest("only in stock and cheapest", existing)
        );

        assertEquals("keyboard", refined.getFilters().getSearch());
        assertEquals("Electronics", refined.getFilters().getCategory());
        assertEquals(new BigDecimal("4000"), refined.getFilters().getMaxPrice());
        assertTrue(refined.getFilters().getInStock());
        assertEquals("price,ASC", refined.getFilters().getSort());

        ProductFilterChatResponse cleared = service.suggestFilters(
                new ProductFilterChatRequest("reset all filters", refined.getFilters())
        );

        assertNull(cleared.getFilters().getSearch());
        assertNull(cleared.getFilters().getCategory());
        assertNull(cleared.getFilters().getMaxPrice());
        assertNull(cleared.getFilters().getInStock());
        assertNull(cleared.getFilters().getSort());
    }

    @Test
    @DisplayName("suggestFilters should read GEMINI_API_KEY from system properties when Dotenv loads it locally")
    void suggestFilters_withSystemPropertyApiKey_callsGemini() throws Exception {
        geminiConfig.setApiKey(null);
        AtomicReference<ClientRequest> capturedRequest = new AtomicReference<>();

        String innerJson = objectMapper.writeValueAsString(Map.of(
                "reply", "Filtered Electronics.",
                "search", "laptop",
                "category", "Electronics",
                "sort", "price,ASC"
        ));
        String geminiEnvelope = objectMapper.writeValueAsString(Map.of(
                "candidates", List.of(Map.of(
                        "content", Map.of("parts", List.of(Map.of("text", innerJson)))
                ))
        ));

        ExchangeFunction exchange = request -> {
            capturedRequest.set(request);
            return Mono.just(ClientResponse.create(HttpStatus.OK)
                    .header(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                    .body(geminiEnvelope)
                    .build());
        };

        System.setProperty("GEMINI_API_KEY", "sys-prop-gemini-key");
        try {
            GeminiProductFilterService service = createService(WebClient.builder().exchangeFunction(exchange).build());
            ProductFilterChatResponse response = service.suggestFilters(
                    new ProductFilterChatRequest("electronics laptop cheapest", null)
            );
            assertTrue(response.isUsedAi());
            assertEquals("sys-prop-gemini-key", capturedRequest.get().headers().getFirst("x-goog-api-key"));
        } finally {
            System.clearProperty("GEMINI_API_KEY");
        }
    }

    @Test
    @DisplayName("fallback parser should singularize plural item words like shirts under 1500")
    void suggestFilters_pluralShirtsInFallback_normalizesToSingular() {
        geminiConfig.setApiKey(null);
        GeminiProductFilterService service = createService(WebClient.builder().build());

        ProductFilterChatResponse response = service.suggestFilters(
                new ProductFilterChatRequest("show shirts under 1500", null)
        );

        assertFalse(response.isUsedAi());
        assertEquals("shirt", response.getFilters().getSearch());
        assertEquals(new BigDecimal("1500"), response.getFilters().getMaxPrice());
    }

    @Test
    @DisplayName("fallback parser strips occasion noise for festive shirts and answers policy/availability Q&A without wiping filters")
    void suggestFilters_occasionAndQuestions_behaveIntuitively() {
        geminiConfig.setApiKey(null);
        when(productService.getCatalogSummaryForAssistant()).thenReturn(List.of(
                "Festive Cotton Shirt [Footwear, ৳1250, In stock (8)] - Breathable cotton shirt"
        ));
        GeminiProductFilterService service = createService(WebClient.builder().build());

        ProductFilterChatResponse festiveShirt = service.suggestFilters(
                new ProductFilterChatRequest("for a festive season show shirt", null)
        );
        assertTrue(festiveShirt.isApplyFilters());
        assertEquals("shirt", festiveShirt.getFilters().getSearch());

        ProductFilterChatResponse policyAnswer = service.suggestFilters(
                new ProductFilterChatRequest("what payment methods do you accept?", null)
        );
        assertFalse(policyAnswer.isApplyFilters());
        assertNull(policyAnswer.getFilters());
        assertTrue(policyAnswer.getReply().toLowerCase().contains("bkash"));

        ProductFilterChatResponse missingProductAnswer = service.suggestFilters(
                new ProductFilterChatRequest("is there such a product for tractor?", null)
        );
        assertFalse(missingProductAnswer.isApplyFilters());
        assertNull(missingProductAnswer.getFilters());

        ProductFilterChatResponse trackingAnswer = service.suggestFilters(
                new ProductFilterChatRequest("how can I track my order?", null)
        );
        assertFalse(trackingAnswer.isApplyFilters());
        assertNull(trackingAnswer.getFilters());
        assertTrue(trackingAnswer.getReply().toLowerCase().contains("order details"));

        ProductFilterChatResponse suitSearch = service.suggestFilters(
                new ProductFilterChatRequest("show suit", null)
        );
        assertTrue(suitSearch.isApplyFilters());
        assertEquals("suit", suitSearch.getFilters().getSearch());
    }
}
