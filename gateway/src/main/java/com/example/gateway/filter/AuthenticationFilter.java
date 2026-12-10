package com.example.gateway.filter;

import com.example.gateway.dto.CustomUserDetails;
import com.example.gateway.service.JwtService;
import com.example.gateway.util.ResponseUtils;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.github.benmanes.caffeine.cache.Expiry;
import io.jsonwebtoken.Claims;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.ReactiveSecurityContextHolder;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.server.WebFilter;
import org.springframework.web.server.WebFilterChain;
import reactor.core.publisher.Mono;

import java.util.Optional;
import java.util.concurrent.TimeUnit;

import static com.example.gateway.filter.LoggingFilter.MDC_USER_ID_KEY;

@Slf4j
@RequiredArgsConstructor
public class AuthenticationFilter implements WebFilter {

    public static final String BEARER_PREFIX = "Bearer ";

    private final JwtService jwtService;

    private final ReactiveStringRedisTemplate reactiveStringRedisTemplate;

    private final String revokedTokensPrefix;

    // Local cache to reduce Redis traffic:
    // Blacklisted JTIs (true) are cached for 10 minutes.
    // Non-blacklisted JTIs (false) are cached for 15 seconds.
    // SECURITY NOTE: The 15-second cache for non-blacklisted tokens means a freshly revoked token
    // can still pass through for up to 15 seconds until the cache entry expires.
    // This is an accepted trade-off for performance (reduces Redis round-trips).
    private final Cache<String, Boolean> blacklistStatusCache = Caffeine.newBuilder()
            .expireAfter(new Expiry<String, Boolean>() {
                @Override
                public long expireAfterCreate(String key, Boolean value, long currentTime) {
                    if (Boolean.TRUE.equals(value)) {
                        return TimeUnit.MINUTES.toNanos(10);
                    } else {
                        return TimeUnit.SECONDS.toNanos(15);
                    }
                }

                @Override
                public long expireAfterUpdate(String key, Boolean value, long currentTime, long currentDuration) {
                    return currentDuration;
                }

                @Override
                public long expireAfterRead(String key, Boolean value, long currentTime, long currentDuration) {
                    return currentDuration;
                }
            })
            .maximumSize(20000)
            .build();

    @Override
    public @NonNull Mono<Void> filter(ServerWebExchange exchange, @NonNull WebFilterChain chain) {

        String authHeader = exchange.getRequest().getHeaders().getFirst(HttpHeaders.AUTHORIZATION);

        if (!StringUtils.hasText(authHeader) || !authHeader.startsWith(BEARER_PREFIX)) {
            log.debug("No Bearer token found in request headers");
            return chain.filter(exchange);
        }

        String token = authHeader.substring(BEARER_PREFIX.length());

        try {
            Claims claims = jwtService.parseAccessTokenClaims(token);
            String jti = claims.getId();
            boolean logoutRequest = isLogoutPath(exchange.getRequest().getURI().getPath());
            if (logoutRequest) {
                blacklistStatusCache.invalidate(jti);
            }

            // 1. Check local cache first for individual JTI revocation
            Boolean cachedStatus = blacklistStatusCache.getIfPresent(jti);
            if (Boolean.TRUE.equals(cachedStatus)) {
                log.warn("Access token JTI: {} is revoked/blacklisted (local cache hit)", jti);
                return passOrReject(exchange, chain, HttpStatus.UNAUTHORIZED, "Access token has been revoked");
            }

            Mono<Boolean> jtiCheck = (!logoutRequest && cachedStatus != null)
                    ? Mono.just(false)
                    : checkJtiBlacklisted(jti, !logoutRequest);

            return jtiCheck
                    .flatMap(isBlacklisted -> {
                        if (isBlacklisted) {
                            log.warn("Access token JTI: {} is revoked/blacklisted", jti);
                            return passOrReject(exchange, chain, HttpStatus.UNAUTHORIZED, "Access token has been revoked");
                        }
                        return checkUserRevoked(claims)
                                .flatMap(isUserRevoked -> {
                                    if (isUserRevoked) {
                                        log.warn("Session revoked for user {}", claims.getSubject());
                                        return passOrReject(exchange, chain, HttpStatus.UNAUTHORIZED, "Session has been revoked");
                                    }
                                    return proceedWithAuthentication(exchange, chain, claims);
                                });
                    })
                    .doFinally(signal -> {
                        if (logoutRequest) {
                            blacklistStatusCache.invalidate(jti);
                        }
                    })
                    .onErrorResume(RedisUnavailableException.class, e ->
                            ResponseUtils.error(exchange, HttpStatus.SERVICE_UNAVAILABLE,
                                    "Service temporarily unavailable — unable to verify token status")
                    );
        } catch (Exception e) {
            log.error("Invalid or expired JWT token: {}", e.getMessage());
            return passOrReject(exchange, chain, HttpStatus.UNAUTHORIZED, "Invalid or expired access token");
        }
    }

    private Mono<Boolean> checkJtiBlacklisted(String jti, boolean cacheNegativeResult) {
        String cacheKey = revokedTokensPrefix + jti;
        return reactiveStringRedisTemplate.hasKey(cacheKey)
                .doOnNext(isBlacklisted -> {
                    if (Boolean.TRUE.equals(isBlacklisted) || cacheNegativeResult) {
                        blacklistStatusCache.put(jti, isBlacklisted);
                    }
                })
                .onErrorMap(e -> {
                    log.error("Redis error checking revoked tokens blacklist for JTI {}: {}", jti, e.getMessage());
                    return new RedisUnavailableException(e);
                });
    }

    private Mono<Boolean> checkUserRevoked(Claims claims) {
        String userId = claims.getSubject();
        var valueOps = reactiveStringRedisTemplate.opsForValue();
        if (!StringUtils.hasText(userId) || valueOps == null) {
            return Mono.just(false);
        }

        return valueOps.get(revokedTokensPrefix + "user:" + userId)
                .map(Optional::of)
                .defaultIfEmpty(Optional.empty())
                .onErrorMap(e -> {
                    log.error("Redis error checking user revocation for user {}: {}", userId, e.getMessage());
                    return new RedisUnavailableException(e);
                })
                .map(optVal -> {
                    if (optVal.isEmpty()) {
                        return false;
                    }
                    try {
                        long revokedAtMilli = Long.parseLong(optVal.get().trim());
                        Long iatMs = claims.get("iatMs", Long.class);
                        long tokenIssuedAt = iatMs != null
                                ? iatMs
                                : (claims.getIssuedAt() != null ? claims.getIssuedAt().getTime() : 0L);
                        return tokenIssuedAt <= revokedAtMilli;
                    } catch (NumberFormatException ignored) {
                        return false;
                    }
                });
    }

    private Mono<Void> passOrReject(ServerWebExchange exchange, WebFilterChain chain, HttpStatus status, String message) {
        String path = exchange.getRequest().getURI().getPath();
        if (isLogoutPath(path)) {
            return chain.filter(exchange);
        }
        return ResponseUtils.error(exchange, status, message);
    }

    private static boolean isLogoutPath(String path) {
        return "/auth/logout".equals(path) || "/api/auth/logout".equals(path);
    }

    private static final class RedisUnavailableException extends RuntimeException {
        RedisUnavailableException(Throwable cause) {
            super(cause);
        }
    }

    private Mono<Void> proceedWithAuthentication(ServerWebExchange exchange, WebFilterChain chain, Claims claims) {
        CustomUserDetails userDetails = new CustomUserDetails(claims);

        if (!userDetails.isEnabled()) {
            log.warn("User is not active: {}", userDetails.getEmail());
            return passOrReject(exchange, chain, HttpStatus.UNAUTHORIZED, "User account is inactive");
        }

        UsernamePasswordAuthenticationToken authentication =
                new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities());

        exchange.getAttributes().put(MDC_USER_ID_KEY, userDetails.getId());

        return chain.filter(exchange)
                .contextWrite(ctx -> ctx
                        .put(MDC_USER_ID_KEY, userDetails.getId().toString())
                        .putAll(ReactiveSecurityContextHolder.withAuthentication(authentication))
                );
    }
}
