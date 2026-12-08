package com.example.ecom.payment.controller;

import com.example.ecom.common.annotation.Idempotent;
import com.example.ecom.payment.config.BkashConfigProperties;
import com.example.ecom.common.dto.ApiResponse;
import com.example.ecom.common.utils.ResponseUtils;
import com.example.ecom.order.service.OrderService;
import com.example.ecom.payment.dto.CreatePaymentRequest;
import com.example.ecom.payment.dto.CreatePaymentResponse;
import com.example.ecom.payment.dto.PaymentSummaryResponse;
import com.example.ecom.payment.service.PaymentService;
import tools.jackson.databind.JsonNode;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

import com.example.ecom.common.dto.CustomUserDetails;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;

@Slf4j
@RestController
@RequestMapping("/payment")
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentService paymentService;

    private final OrderService orderService;

    private final BkashConfigProperties config;

    /**
     * Called by React to initiate payment
     */
    @Idempotent
    @PostMapping
    public ResponseEntity<ApiResponse<String>> createPayment(@Valid @RequestBody CreatePaymentRequest request,
                                                            @AuthenticationPrincipal CustomUserDetails userDetails) {

        String bkashURL = paymentService.create(request, userDetails);
        return ResponseUtils.ok(bkashURL, "found");
    }

    /**
     * bKash redirects here after user completes/cancels/fails payment.
     * This is a GET callback — we execute the payment, then redirect to React.
     */
    @GetMapping("/callback")
    public void callback(@RequestParam String paymentID,
                         @RequestParam String status,
                         HttpServletResponse httpResponse) throws IOException {

        log.info("Callback hit — paymentID={}, status={}", paymentID, status);

        UUID orderId = paymentService.getOrderIdByPaymentId(paymentID);

        if (orderId == null) {
            log.error("Order not found for paymentID: {}", paymentID);
            httpResponse.sendRedirect(config.getFrontendFailUrl() + "?reason=not_found");
            return;
        }

        if (!"success".equalsIgnoreCase(status)) {
            log.warn("payment failed/cancelled. paymentID={}, status={}", paymentID, status);
            paymentService.updatePaymentStatus(paymentID, null, false);

            httpResponse.sendRedirect(config.getFrontendFailUrl()
                    + "?orderId=" + orderId
                    + "&status=" + status);
            return;
        }

        try {
            CreatePaymentResponse result = paymentService.execute(paymentID);

            if ("0000".equals(result.getStatusCode()) && "Completed".equals(result.getTransactionStatus())) {
                orderService.acceptOrderForPrepayment(orderId);
                paymentService.updatePaymentStatus(paymentID, result, true);

                httpResponse.sendRedirect(config.getFrontendSuccessUrl()
                        + "?orderId=" + orderId
                        + "&paymentID=" + URLEncoder.encode(result.getPaymentID(), StandardCharsets.UTF_8)
                        + "&trxID=" + URLEncoder.encode(result.getTrxID(), StandardCharsets.UTF_8)
                        + "&amount=" + URLEncoder.encode(result.getAmount(), StandardCharsets.UTF_8)
                        + "&status=success");
            } else {
                paymentService.updatePaymentStatus(paymentID, result, false);

                httpResponse.sendRedirect(config.getFrontendFailUrl()
                        + "?orderId=" + orderId
                        + "&status=failure"
                        + "&reason=" + URLEncoder.encode(result.getStatusMessage(), StandardCharsets.UTF_8));
            }
        } catch (Exception e) {
            log.error("Execute payment error", e);
            paymentService.updatePaymentStatus(paymentID, null, false);

            httpResponse.sendRedirect(config.getFrontendFailUrl()
                    + "?orderId=" + orderId
                    + "&reason=server_error");
        }
    }

    /**
     * Get latest stored payment metadata for an order
     */
    @GetMapping("/order/{orderId}")
    public ResponseEntity<ApiResponse<PaymentSummaryResponse>> findByOrderId(@PathVariable UUID orderId,
                                                                           @AuthenticationPrincipal CustomUserDetails userDetails) {
        PaymentSummaryResponse summary = paymentService.findLatestByOrderId(orderId, userDetails).orElse(null);
        return ResponseUtils.ok(summary, "Payment lookup completed");
    }

    /**
     * Query payment status
     */
    @GetMapping("/query/{paymentId}")
    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    public ResponseEntity<ApiResponse<JsonNode>> findById(@PathVariable String paymentId) {
        return ResponseUtils.ok(paymentService.findByPaymentId(paymentId), "Payment queried successfully");
    }

    /**
     * Refund endpoint
     */
    @Idempotent
    @PostMapping("/refund")
    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    public ResponseEntity<ApiResponse<JsonNode>> refundPayment(@RequestParam String paymentID,
                                                                @RequestParam String trxID,
                                                                @RequestParam String amount,
                                                                @RequestParam(defaultValue = "Customer request") String reason) {

        return ResponseUtils.ok(paymentService.refundPayment(paymentID, trxID, amount, reason), "Refund processed");
    }
}
