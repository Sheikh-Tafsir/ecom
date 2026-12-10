package com.example.gateway.config;

import com.example.gateway.service.JwtService;
import com.example.gateway.service.RateLimiterService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.web.server.ServerHttpSecurity;
import org.springframework.security.web.server.SecurityWebFilterChain;
import org.springframework.security.web.server.WebFilterChainProxy;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.reactive.server.WebTestClient;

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

    private WebTestClient buildSecurityWebTestClient(boolean apiDocsEnabled) {
        SecurityConfig config = new SecurityConfig(jwtService, rateLimiterService, reactiveStringRedisTemplate);
        ReflectionTestUtils.setField(config, "allowedOrigins", "https://localhost");
        ReflectionTestUtils.setField(config, "revokedTokensPrefix", "v1:revokedAccessTokens::");
        ReflectionTestUtils.setField(config, "internalServiceKey", "configured-internal-key");
        ReflectionTestUtils.setField(config, "apiDocsEnabled", apiDocsEnabled);

        SecurityWebFilterChain chain = config.securityWebFilterChain(ServerHttpSecurity.http());
        return WebTestClient
                .bindToWebHandler(exchange -> {
                    exchange.getResponse().setStatusCode(HttpStatus.OK);
                    return exchange.getResponse().setComplete();
                })
                .webFilter(new WebFilterChainProxy(chain))
                .build();
    }

    @Test
    void securityWebFilterChain_permitsPublicActuatorHealthAndMetrics_andDeniesProtectedActuatorAndInternalRoutes() {
        WebTestClient client = buildSecurityWebTestClient(false);

        client.get().uri("/actuator/health").exchange().expectStatus().isOk();
        client.get().uri("/actuator/prometheus").exchange().expectStatus().isOk();
        client.get().uri("/actuator/info").exchange().expectStatus().isOk();

        client.get().uri("/actuator/env").exchange().expectStatus().isUnauthorized();
        client.get().uri("/api/actuator/health").exchange().expectStatus().isUnauthorized();
        client.get().uri("/api/actuator/prometheus").exchange().expectStatus().isUnauthorized();
        client.post().uri("/api/actuator/refresh")
                .header("X-Internal-Service-Key", "configured-internal-key")
                .exchange()
                .expectStatus().isUnauthorized();

        client.post().uri("/actuator/refresh")
                .header("X-Internal-Service-Key", "wrong-key")
                .exchange()
                .expectStatus().isUnauthorized();
        client.post().uri("/actuator/refresh")
                .header("X-Internal-Service-Key", "configured-internal-key")
                .exchange()
                .expectStatus().isOk();

        client.get().uri("/api/internal/users/batch").exchange().expectStatus().isUnauthorized();
        client.get().uri("/api/v3/api-docs").exchange().expectStatus().isUnauthorized();
        client.get().uri("/api/chats/v3/api-docs").exchange().expectStatus().isUnauthorized();
        client.get().uri("/api/swagger-ui.html").exchange().expectStatus().isUnauthorized();
    }

    @Test
    void securityWebFilterChain_allowsDocsOnlyWhenApiDocsEnabled() {
        WebTestClient client = buildSecurityWebTestClient(true);

        client.get().uri("/api/v3/api-docs").exchange().expectStatus().isOk();
        client.get().uri("/api/chats/v3/api-docs").exchange().expectStatus().isOk();
        client.get().uri("/api/swagger-ui.html").exchange().expectStatus().isOk();
    }
}
