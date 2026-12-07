package com.example.ecom.common.utils;

import org.springframework.util.StringUtils;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

public final class InternalServiceKeyUtil {

    private InternalServiceKeyUtil() {
    }

    /**
     * Constant-time, fail-closed comparison for internal service-to-service keys.
     * Hashes both inputs with SHA-256 first so length mismatches do not leak key length.
     */
    public static boolean isValidKey(String providedKey, String expectedKey) {
        if (!StringUtils.hasText(expectedKey) || !StringUtils.hasText(providedKey)) {
            return false;
        }
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] providedHash = digest.digest(providedKey.getBytes(StandardCharsets.UTF_8));
            byte[] expectedHash = digest.digest(expectedKey.getBytes(StandardCharsets.UTF_8));
            return MessageDigest.isEqual(providedHash, expectedHash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
