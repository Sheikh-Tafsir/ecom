package com.example.gateway.config;

import com.example.gateway.service.JwtService;
import com.example.gateway.service.RateLimiterService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

@ExtendWith(MockitoExtension.class)
class SecurityConfigTest {

    @Mock
    private JwtService jwtService;

    @Mock
    private RateLimiterService rateLimiterService;

    @Mock
    private ReactiveStringRedisTemplate reactiveStringRedisTemplate;

    @Test
    void isValidInternalKey_staticHelper_validatesConstantTimeAndFailsClosed() {
        String expected = "super-secret-internal-key-value-32chars";

        assertTrue(SecurityConfig.isValidInternalKey(expected, expected));
        assertFalse(SecurityConfig.isValidInternalKey("super-secret-internal-key-value-32charX", expected));
        assertFalse(SecurityConfig.isValidInternalKey("short", expected));
        assertFalse(SecurityConfig.isValidInternalKey(null, expected));
        assertFalse(SecurityConfig.isValidInternalKey("", expected));
        assertFalse(SecurityConfig.isValidInternalKey("   ", expected));
        assertFalse(SecurityConfig.isValidInternalKey(expected, null));
        assertFalse(SecurityConfig.isValidInternalKey(expected, ""));
        assertFalse(SecurityConfig.isValidInternalKey(expected, "   "));
    }

    @Test
    void isValidInternalKey_instanceHelper_usesConfiguredInternalServiceKey() {
        SecurityConfig config = new SecurityConfig(jwtService, rateLimiterService, reactiveStringRedisTemplate);
        ReflectionTestUtils.setField(config, "internalServiceKey", "configured-internal-key");

        assertTrue(config.isValidInternalKey("configured-internal-key"));
        assertFalse(config.isValidInternalKey("wrong-key"));
        assertFalse(config.isValidInternalKey(null));
        assertFalse(config.isValidInternalKey("  "));
    }
}
