package com.example.ecom.auth.service;

import com.example.ecom.auth.dto.TokenDto;
import com.example.ecom.auth.repository.UserRefreshTokenRepository;
import com.example.ecom.user.user.enums.UserRefreshTokenStatus;
import com.example.ecom.common.exception.InvalidRefreshTokenException;
import com.example.ecom.user.user.model.User;
import com.example.ecom.user.user.model.UserRefreshToken;
import com.example.ecom.common.service.JwtService;
import io.jsonwebtoken.Claims;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.ValidationException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;

import static com.example.ecom.common.utils.CacheConstants.CACHE_REVOKED_ACCESS_TOKENS;
import static com.example.ecom.common.utils.CacheConstants.CACHE_ROTATED_TOKENS;
import static com.example.ecom.common.utils.CookieUtils.addCookie;
import static com.example.ecom.common.utils.CookieUtils.getCookieValue;
import static com.example.ecom.common.utils.Utils.isEnvironmentProduction;
import static java.util.Objects.isNull;
import static org.springframework.util.StringUtils.hasText;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthTokenService {

    @Value("${spring.profiles.active:dev}")
    private String springProfile;

    @Value("${jwt.refresh-token.name:refreshToken}")
    private String refreshTokenName;

    @Value("${jwt.refresh-token.expiration:604800}")
    private long refreshTokenValidity;

    private final JwtService jwtService;

    private final UserRefreshTokenRepository userRefreshTokenRepository;

    private final CacheManager cacheManager;

    public void addRefreshCookie(HttpServletResponse response, TokenDto authResponse) {
        addCookie(response, refreshTokenName, authResponse.getRefreshToken(), refreshTokenValidity,
                isEnvironmentProduction(springProfile));
    }

    @Transactional
    public TokenDto getAuthTokens(User user) {
        return getAuthTokens(user, null);
    }

    @Transactional
    public TokenDto getAuthTokens(User user, Date refreshTokenExpiration) {
        if (user.isNotActive()) {
            throw new ValidationException("User is " + user.getStatus().getValue());
        }

        String accessToken = jwtService.generateAccessToken(user);
        String refreshToken = isNull(refreshTokenExpiration)
                ? jwtService.generateRefreshToken(user)
                : jwtService.generateRefreshToken(user, refreshTokenExpiration);

        createRefreshTokenRecord(user, refreshToken);

        return TokenDto.builder().accessToken(accessToken).refreshToken(refreshToken).build();
    }

    @Transactional(noRollbackFor = InvalidRefreshTokenException.class)
    public TokenDto refreshAccessToken(HttpServletRequest request) {
        String refreshToken = getCookieValue(request, refreshTokenName);

        if (!isRefreshTokenValid(refreshToken)) {
            throw new InvalidRefreshTokenException("Invalid refresh token");
        }

        String jti = jwtService.getJtiFromRefreshToken(refreshToken);
        Cache rotatedTokensCache = cacheManager.getCache(CACHE_ROTATED_TOKENS);
        if (rotatedTokensCache != null) {
            TokenDto cachedTokens = rotatedTokensCache.get(jti, TokenDto.class);
            if (cachedTokens != null && !isCachedRotationInvalidated(cachedTokens)) {
                log.info("Refresh token JTI: {} was recently rotated. Returning cached tokens.", jti);
                return cachedTokens;
            }
        }

        User user = validateAndRevokeRefreshToken(refreshToken);

        Date refreshTokenExpiration = jwtService.getExpirationFromRefreshToken(refreshToken);
        TokenDto newTokens = getAuthTokens(user, refreshTokenExpiration);

        if (rotatedTokensCache != null) {
            rotatedTokensCache.put(jti, newTokens);
        }

        return newTokens;
    }

    private boolean isCachedRotationInvalidated(TokenDto cachedTokens) {
        try {
            if (cachedTokens == null || !hasText(cachedTokens.getAccessToken())) {
                return true;
            }
            Claims claims = jwtService.parseAccessTokenClaims(cachedTokens.getAccessToken());
            Cache revokedCache = cacheManager.getCache(CACHE_REVOKED_ACCESS_TOKENS);
            if (revokedCache == null) {
                return false;
            }
            if (hasText(claims.getId()) && revokedCache.get(claims.getId()) != null) {
                return true;
            }
            String userId = claims.getSubject();
            Cache.ValueWrapper wrapper = hasText(userId) ? revokedCache.get("user:" + userId) : null;
            if (wrapper == null || wrapper.get() == null) {
                return false;
            }
            long revokedAt = Long.parseLong(wrapper.get().toString().trim());
            Long iatMs = claims.get("iatMs", Long.class);
            long issuedMs = iatMs != null ? iatMs : (claims.getIssuedAt() != null ? claims.getIssuedAt().getTime() : 0L);
            return issuedMs <= revokedAt;
        } catch (Exception e) {
            return true;
        }
    }

    @Transactional
    public void logout(HttpServletRequest request, HttpServletResponse response) {
        String refreshToken = getCookieValue(request, refreshTokenName);

        if (hasText(refreshToken) && jwtService.isRefreshTokenValid(refreshToken)) {
            String jti = jwtService.getJtiFromRefreshToken(refreshToken);
            revokeTokenRecord(jti);
        }

        // Blacklist Access Token in cache
        String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (hasText(authHeader) && authHeader.startsWith("Bearer ")) {
            String accessToken = authHeader.substring(7);
            try {
                String accessJti = jwtService.getJtiFromAccessToken(accessToken);
                if (accessJti != null) {
                    Cache revokedAccessTokensCache = cacheManager.getCache(CACHE_REVOKED_ACCESS_TOKENS);
                    if (revokedAccessTokensCache != null) {
                        revokedAccessTokensCache.put(accessJti, true);
                    }
                }
            } catch (Exception e) {
                log.warn("Could not extract JTI from access token during logout: {}", e.getMessage());
            }
        }

        addCookie(response, refreshTokenName, null, 0, isEnvironmentProduction(springProfile));
    }

    @Transactional
    public void revokeAllForUser(UUID userId) {
        if (userId != null) {
            userRefreshTokenRepository.revokeAllForUser(userId, UserRefreshTokenStatus.REVOKED);
            log.info("Revoked all active refresh tokens for user: {}", userId);

            if (cacheManager != null) {
                Cache revokedTokensCache = cacheManager.getCache(CACHE_REVOKED_ACCESS_TOKENS);

                if (revokedTokensCache != null) {
                    revokedTokensCache.put("user:" + userId, System.currentTimeMillis());
                    log.info("Blacklisted active access tokens for user: {}", userId);
                }
            }
        }
    }

    // -- Persistence Helpers --

    private void createRefreshTokenRecord(User user, String refreshToken) {
        UserRefreshToken userRefreshToken = new UserRefreshToken();
        userRefreshToken.setUser(user);
        userRefreshToken.setJti(jwtService.getJtiFromRefreshToken(refreshToken));

        userRefreshTokenRepository.save(userRefreshToken);
    }

    private void revokeTokenRecord(String jti) {
        userRefreshTokenRepository.findByJti(jti).ifPresent(token -> {
            token.setStatus(UserRefreshTokenStatus.REVOKED);
        });
    }

    private User validateAndRevokeRefreshToken(String refreshToken) {
        String jti = jwtService.getJtiFromRefreshToken(refreshToken);
        UserRefreshToken userRefreshToken = userRefreshTokenRepository.findDetailsByJti(jti)
                .orElseThrow(() -> new InvalidRefreshTokenException("Refresh token not found"));

        if (userRefreshToken.isInvalid()) {
            log.warn("Refresh token reuse detected for JTI: {}. Revoking all tokens for user.", jti);
            if (userRefreshToken.getUser() != null) {
                revokeAllForUser(userRefreshToken.getUser().getId());
            }
            throw new InvalidRefreshTokenException("Refresh token has been reused. All active sessions have been invalidated for security.");
        }

        userRefreshToken.setStatus(UserRefreshTokenStatus.REVOKED);

        User user = userRefreshToken.getUser();
        if (isNull(user) || user.isNotActive()) {
            throw new InvalidRefreshTokenException("Refresh token user is invalid");
        }

        return user;
    }

    private boolean isRefreshTokenValid(String token) {
        return hasText(token) && jwtService.isRefreshTokenValid(token);
    }

    @Transactional
    public void deleteRevokedRefreshTokens(int cutoffDays) {
        log.info("Starting cron: Delete Revoked Refresh Tokens (cutoffDays={})", cutoffDays);

        Instant cutoff = Instant.now().minus(Duration.ofDays(cutoffDays));
        int deletedCount = userRefreshTokenRepository.deleteRevoked(UserRefreshTokenStatus.REVOKED, cutoff);

        log.info("Completed cron: Delete Revoked Refresh Tokens (deletedTokens={})", deletedCount);
    }
}
