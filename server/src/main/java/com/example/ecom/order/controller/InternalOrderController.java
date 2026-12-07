package com.example.ecom.order.controller;

import com.example.ecom.common.dto.ApiResponse;
import com.example.ecom.common.service.MessageService;
import com.example.ecom.common.utils.InternalServiceKeyUtil;
import com.example.ecom.common.utils.ResponseUtils;
import com.example.ecom.order.dto.OrderDeliveryParticipantsResponse;
import com.example.ecom.order.service.OrderService;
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
    private final OrderService orderService;
    private final MessageService messageService;

    @Value("${app.internal.service-key}")
    private String internalServiceKey;

    @GetMapping("/{id}/tracking-access")
    public ResponseEntity<ApiResponse<Boolean>> hasTrackingAccess(
            @PathVariable UUID id,
            @RequestParam UUID userId,
            @RequestHeader(value = "X-Internal-Service-Key", required = false) String providedKey
    ) {
        validateInternalKey(providedKey);

        boolean allowed = orderTrackingService.hasTrackingAccess(id, userId);
        return ResponseUtils.ok(allowed, messageService.get("successfully.found", "Order tracking access"));
    }

    @GetMapping("/{id}/delivery-participants")
    public ResponseEntity<ApiResponse<OrderDeliveryParticipantsResponse>> getDeliveryParticipants(
            @PathVariable UUID id,
            @RequestHeader(value = "X-Internal-Service-Key", required = false) String providedKey
    ) {
        validateInternalKey(providedKey);

        OrderDeliveryParticipantsResponse participants = orderService.getDeliveryParticipants(id);
        return ResponseUtils.ok(participants, messageService.get("successfully.found", "Order delivery participants"));
    }

    private void validateInternalKey(String providedKey) {
        if (!InternalServiceKeyUtil.isValidKey(providedKey, internalServiceKey)) {
            log.warn("Unauthorized internal order check: invalid or missing X-Internal-Service-Key");
            throw new AccessDeniedException("Invalid or missing internal service key");
        }
    }
}
