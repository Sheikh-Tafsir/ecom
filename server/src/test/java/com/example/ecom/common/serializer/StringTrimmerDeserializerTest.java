package com.example.ecom.common.serializer;

import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.module.SimpleModule;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class StringTrimmerDeserializerTest {

    private ObjectMapper objectMapper;

    @BeforeEach
    void setUp() {
        SimpleModule module = new SimpleModule();
        module.addDeserializer(String.class, new StringTrimmerDeserializer());
        objectMapper = JsonMapper.builder()
                .addModule(module)
                .build();
    }

    @Test
    @DisplayName("Trims leading and trailing whitespace from a JSON string value")
    void deserialize_stringWithWhitespace_returnsTrimmedValue() {
        String json = "{\"name\": \"  John Doe  \"}";
        TestDto result = objectMapper.readValue(json, TestDto.class);
        assertEquals("John Doe", result.name);
    }

    @Test
    @DisplayName("Returns string as-is when there is no whitespace")
    void deserialize_noWhitespace_returnsAsIs() {
        String json = "{\"name\": \"Alice\"}";
        TestDto result = objectMapper.readValue(json, TestDto.class);
        assertEquals("Alice", result.name);
    }

    @Test
    @DisplayName("Returns null for a null JSON value")
    void deserialize_nullValue_returnsNull() {
        String json = "{\"name\": null}";
        TestDto result = objectMapper.readValue(json, TestDto.class);
        assertNull(result.name);
    }

    @Test
    @DisplayName("Trims string with only whitespace to empty string")
    void deserialize_onlyWhitespace_returnsEmpty() {
        String json = "{\"name\": \"   \"}";
        TestDto result = objectMapper.readValue(json, TestDto.class);
        assertEquals("", result.name);
    }

    static class TestDto {
        public String name;
    }
}
