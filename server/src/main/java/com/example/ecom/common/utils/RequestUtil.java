package com.example.ecom.common.utils;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.net.InetAddress;
import java.net.UnknownHostException;

public final class RequestUtil {

    private RequestUtil() {
    }

    public static String getClientIp() {
        return getClientIp(getCurrentRequest());
    }

    public static String getClientIp(HttpServletRequest request) {
        if (request == null) {
            return null;
        }

        String remoteAddr = request.getRemoteAddr();
        if (isTrustedProxyHop(remoteAddr)) {
            String xRealIp = request.getHeader("X-Real-IP");
            if (xRealIp != null && !xRealIp.isBlank()) {
                return xRealIp.trim();
            }

            String xForwardedFor = request.getHeader("X-Forwarded-For");
            if (xForwardedFor != null && !xForwardedFor.isBlank()) {
                return xForwardedFor.split(",")[0].trim();
            }
        }

        return remoteAddr;
    }

    private static boolean isTrustedProxyHop(String remoteAddr) {
        if (remoteAddr == null || remoteAddr.isBlank()) {
            return false;
        }
        try {
            InetAddress addr = InetAddress.getByName(remoteAddr.trim());
            byte[] raw = addr.getAddress();
            boolean isIpv6Ula = raw.length == 16 && (raw[0] & 0xfe) == 0xfc;
            return addr.isLoopbackAddress() || addr.isSiteLocalAddress() || addr.isLinkLocalAddress() || isIpv6Ula;
        } catch (UnknownHostException ignored) {
            return false;
        }
    }

    public static HttpServletRequest getCurrentRequest() {
        ServletRequestAttributes attributes = (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
        return attributes != null ? attributes.getRequest() : null;
    }
}
