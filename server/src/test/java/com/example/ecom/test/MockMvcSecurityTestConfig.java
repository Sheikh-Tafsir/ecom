package com.example.ecom.test;

import com.example.ecom.common.enums.Permission;
import com.example.ecom.common.enums.UserStatus;
import com.example.ecom.common.service.JwtService;
import com.example.ecom.user.user.model.Role;
import com.example.ecom.user.user.model.User;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.cache.CacheManager;
import org.springframework.cache.concurrent.ConcurrentMapCacheManager;
import org.springframework.context.annotation.Bean;

import java.util.Set;
import java.util.UUID;

import static com.example.ecom.common.utils.CacheConstants.CACHE_IDEMPOTENCY;
import static com.example.ecom.common.utils.CacheConstants.CACHE_REVOKED_ACCESS_TOKENS;

@TestConfiguration
public class MockMvcSecurityTestConfig {

    @Bean
    public CacheManager cacheManager() {
        return new ConcurrentMapCacheManager(CACHE_REVOKED_ACCESS_TOKENS, CACHE_IDEMPOTENCY);
    }

    public static String mintAccessToken(JwtService jwtService, UUID userId, UserStatus status, Permission... permissions) {
        User user = new User();
        user.setId(userId);
        user.setName("Test User");
        user.setEmail("test@example.com");
        user.setPassword("encoded");
        user.setStatus(status);
        if (permissions != null && permissions.length > 0) {
            Role role = new Role();
            role.setId(UUID.randomUUID());
            role.setName("TestRole");
            role.setPermissions(Set.of(permissions));
            user.setRoles(Set.of(role));
        }
        return jwtService.generateAccessToken(user);
    }
}
