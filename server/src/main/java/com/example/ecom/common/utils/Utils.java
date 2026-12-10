package com.example.ecom.common.utils;

import com.example.ecom.common.exception.MultipleValidationException;
import com.example.ecom.common.serializer.StringTrimmerDeserializer;
import tools.jackson.databind.MapperFeature;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.SerializationFeature;
import tools.jackson.databind.cfg.DateTimeFeature;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.module.SimpleModule;
import org.apache.commons.codec.digest.DigestUtils;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.util.StringUtils;
import org.springframework.validation.BindingResult;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.Collection;
import java.util.Collections;
import java.util.Locale;

public final class Utils {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    public static final int MAX_PAGE_SIZE = 24;

    public static final int MAX_SEARCH_SIZE = 5;

    public static final String PRODUCTION_ENVIRONMENT = "prod";

    public static final String PRODUCTION_ENVIRONMENT_FULL = "production";

    public static final ObjectMapper OBJECT_MAPPER;

    static {
        OBJECT_MAPPER = JsonMapper.builder()
                .disable(DateTimeFeature.WRITE_DATES_AS_TIMESTAMPS)
                .enable(MapperFeature.SORT_PROPERTIES_ALPHABETICALLY)
                .enable(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS)
                .enable(MapperFeature.ACCEPT_CASE_INSENSITIVE_ENUMS)
                .addModule(new SimpleModule("TrimStringsModule")
                        .addDeserializer(String.class, new StringTrimmerDeserializer()))
                .enable(SerializationFeature.INDENT_OUTPUT)
                .build();
    }

    private Utils() {
    }

    public static String objectHash(Object request) {
        if (request == null) {
            return DigestUtils.sha256Hex("NULL_PAYLOAD");
        }
        if (request instanceof String str) {
            return DigestUtils.sha256Hex(str);
        }
        try {
            String json = OBJECT_MAPPER.writeValueAsString(request);
            return DigestUtils.sha256Hex(json);
        } catch (Exception e) {
            return DigestUtils.sha256Hex(request.getClass().getName() + ":" + request.hashCode());
        }
    }

    public static boolean isNull(String s) {
        return s == null || s.trim().isEmpty();
    }

    public static String generateSecureRandomPassword() {
        byte[] randomBytes = new byte[32];
        SECURE_RANDOM.nextBytes(randomBytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);
    }

    public static <T extends Enum<T>> T getEnumRequired(Class<T> enumClass, String value, String enumName) {
        if (!StringUtils.hasText(value)) {
            throw new IllegalArgumentException(enumName + " is null");
        }

        try {
            return Enum.valueOf(enumClass, value);
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Invalid " + enumName + ": " + value);
        }
    }

    public static <T extends Enum<T>> T getEnumNonRequired(Class<T> enumClass, String value, String enumName) {
        if (!StringUtils.hasText(value)) {
            return null;
        }

        try {
            return Enum.valueOf(enumClass, value);
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Invalid " + enumName + ": " + value);
        }
    }

    public static boolean isEmpty(Collection<?> c) {
        return c == null || c.isEmpty();
    }

    public static <T> Collection<T> nullSafeCollection(Collection<T> c) {
        return c == null ? Collections.emptyList() : c;
    }

    public static Pageable getValidPageable(Pageable pageable) {
        return getValidPageable(pageable, MAX_PAGE_SIZE);
    }

    public static Pageable getValidPageable(Pageable pageable, int maxSize) {
        if (pageable == null || pageable.isUnpaged()) {
            return PageRequest.of(0, maxSize);
        }

        return PageRequest.of(pageable.getPageNumber(), Math.min(pageable.getPageSize(), maxSize), pageable.getSort());
    }

    public static void checkErrors(BindingResult bindingResult) {
        if (bindingResult.hasErrors()) {
            throw new MultipleValidationException(bindingResult);
        }
    }

    public static boolean isEnvironmentProduction(String environment) {
        if (!StringUtils.hasText(environment)) {
            return false;
        }

        String trimmed = environment.trim();
        return PRODUCTION_ENVIRONMENT.equalsIgnoreCase(trimmed)
                || PRODUCTION_ENVIRONMENT_FULL.equalsIgnoreCase(trimmed);
    }

    /**
     * Normalizes common English plural nouns to their singular base form for substring search matching.
     */
    public static String singularizeWord(String token) {
        if (token == null || token.length() <= 3) {
            return token == null ? "" : token;
        }
        String lower = token.toLowerCase(Locale.ROOT);
        if (lower.endsWith("ies") && token.length() > 4) {
            return token.substring(0, token.length() - 3) + "y";
        }
        if ((lower.endsWith("ches") || lower.endsWith("shes") || lower.endsWith("sses")
                || lower.endsWith("xes") || lower.endsWith("zes")) && token.length() > 4) {
            return token.substring(0, token.length() - 2);
        }
        if (lower.endsWith("s") && !lower.endsWith("ss") && !lower.endsWith("us") && !lower.endsWith("is")) {
            return token.substring(0, token.length() - 1);
        }
        return token;
    }
}
