package com.example.ecom.order.controller;

import com.example.ecom.common.dto.ApiResponse;
import com.example.ecom.common.service.MessageService;
import com.example.ecom.common.utils.ResponseUtils;
import com.example.ecom.order.service.OrderTrackingService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/internal/orders")
@RequiredArgsConstructor
public class InternalOrderController {

    private final OrderTrackingService orderTrackingService;
    private final MessageService messageService;

    @Value("${app.internal.service-key}")
    private String internalServiceKey;

    @GetMapping("/{id}/tracking-access")
    public ResponseEntity<ApiResponse<Boolean>> hasTrackingAccess(
            @PathVariable UUID id,
            @RequestParam UUID userId,
            @RequestHeader(value = "X-Internal-Service-Key", required = false) String providedKey
    ) {
        if (providedKey == null || !providedKey.equals(internalServiceKey)) {
            log.warn("Unauthorized internal order tracking check: invalid or missing X-Internal-Service-Key");
            throw new AccessDeniedException("Invalid or missing internal service key");
        }

        boolean allowed = orderTrackingService.hasTrackingAccess(id, userId);
        return ResponseUtils.ok(allowed, messageService.get("successfully.found", "Order tracking access"));
    }
}
