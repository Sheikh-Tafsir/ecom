package com.example.ecom;

import io.github.cdimascio.dotenv.Dotenv;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertEquals;

@SpringBootTest
class EcomApplicationTests {

    private static final Dotenv DOTENV = Dotenv.configure()
            .ignoreIfMissing()
            .load();

    @Autowired
    private ObjectMapper objectMapper;

    @DynamicPropertySource
    static void dotenvProperties(DynamicPropertyRegistry registry) {
        DOTENV.entries().forEach(entry -> registry.add(entry.getKey(), entry::getValue));
    }

    @Test
    void contextLoads() {
        Instant sample = Instant.parse("2026-12-07T07:00:00Z");
        assertEquals("\"2026-12-07T07:00:00Z\"", objectMapper.writeValueAsString(sample));
        SamplePayload parsed = objectMapper.readValue(
                "{\"createdAt\":\"2026-12-07T07:00:00Z\",\"unknownField\":\"ignored\"}",
                SamplePayload.class
        );
        assertEquals(sample, parsed.createdAt());
    }

    private record SamplePayload(Instant createdAt) {
    }
}
