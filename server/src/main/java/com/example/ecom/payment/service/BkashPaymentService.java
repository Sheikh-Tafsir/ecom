package com.example.ecom.payment.service;

import com.example.ecom.payment.config.BkashConfigProperties;
import com.example.ecom.payment.enums.PaymentStatus;
import com.example.ecom.payment.model.Payment;
import com.example.ecom.payment.dto.CreatePaymentRequest;
import com.example.ecom.payment.dto.CreatePaymentResponse;
import com.example.ecom.payment.dto.PaymentSummaryResponse;
import com.example.ecom.payment.repository.PaymentRepository;
import com.example.ecom.order.model.Order;
import com.example.ecom.order.model.OrderItem;
import com.example.ecom.order.repository.OrderRepository;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityNotFoundException;
import jakarta.validation.ValidationException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.reactive.function.client.WebClient;

import com.example.ecom.common.dto.CustomUserDetails;
import com.example.ecom.order.enums.OrderStatus;
import com.example.ecom.order.enums.PaymentMethod;
import org.springframework.security.access.AccessDeniedException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static com.example.ecom.common.enums.Permission.ADMIN_ACCESS;
import static com.example.ecom.common.enums.Permission.SUPER_ADMIN_ACCESS;
import static com.example.ecom.common.utils.SecurityUtil.hasPermission;
import static com.example.ecom.common.utils.SecurityUtil.isOwner;
import static com.example.ecom.common.utils.SecurityUtil.throwAccessException;

@Slf4j
@Service
@RequiredArgsConstructor
public class BkashPaymentService implements PaymentService {

    private final BkashConfigProperties config;
    private final BkashTokenService tokenService;
    private final WebClient bkashWebClient;
    private final ObjectMapper objectMapper;
    private final PaymentRepository paymentRepository;
    private final OrderRepository orderRepository;

    /**
     * Step 1: Create a payment and return the bKash payment URL
     */
    @Override
    @Transactional
    public String create(CreatePaymentRequest request, CustomUserDetails userDetails) {
        Order order = orderRepository.findById(request.orderId())
                .orElseThrow(() -> new EntityNotFoundException("Order not found with id: " + request.orderId()));

        if (userDetails != null && !isOwner(order.getUser().getId(), userDetails)
                && !hasPermission(List.of(SUPER_ADMIN_ACCESS.getValue(), ADMIN_ACCESS.getValue()), userDetails)) {
            throwAccessException(order.getUser().getId(), userDetails.getId(), "Order", order.getId());
        }

        if (order.isPaid()) {
            throw new ValidationException("Order is already paid");
        }

        if (order.isCancelledOrRejected()) {
            throw new ValidationException("Cannot pay for cancelled or rejected order");
        }

        if (order.getPaymentMethod() != PaymentMethod.BKASH) {
            throw new ValidationException("Order does not use bKash payment");
        }

        if (order.getStatus() != OrderStatus.PENDING && order.getStatus() != OrderStatus.ACCEPTED) {
            throw new ValidationException("Cannot initiate payment for order in status: " + order.getStatus().getValue());
        }

        for (OrderItem item : order.getItems()) {
            if (item.getProduct().getQuantity() < item.getQuantity()) {
                throw new ValidationException("Insufficient stock for product: " + item.getProduct().getName());
            }
        }

        HttpHeaders headers = authHeaders();

        String merchantInvoiceNumber = "INV-" + UUID.randomUUID().toString().replace("-", "").substring(0, 11).toUpperCase();
        BigDecimal payableAmount = order.getTotalPrice().setScale(2, RoundingMode.HALF_UP);

        Map<String, Object> body = Map.of(
                "mode", "0011",          // Checkout URL mode
                "payerReference", "Order_" + request.orderId(),
                "callbackURL", config.getCallbackUrl(),
                "amount", payableAmount.toString(),
                "currency", "BDT",
                "intent", "sale",
                "merchantInvoiceNumber", merchantInvoiceNumber
        );

        log.info("Requesting bKash payment with body: {}", body);

        String responseBody = bkashWebClient.post()
                .uri(config.getBaseUrl() + "/create")
                .headers(httpHeaders -> httpHeaders.addAll(headers))
                .bodyValue(body)
                .retrieve()
                .bodyToMono(String.class)
                .block();

        log.debug("bKash create payment response: {}", responseBody);
        try {
            JsonNode node = objectMapper.readTree(responseBody);

            if (!"0000".equals(node.path("statusCode").asString())) {
                throw new RuntimeException("bKash create payment failed: " + node.path("statusMessage").asString());
            }

            String bkashURL = node.path("bkashURL").asString();
            String paymentID = node.path("paymentID").asString();

            Payment payment = new Payment();
            payment.setOrderId(request.orderId());
            payment.setPaymentIntentId(paymentID);
            payment.setMerchantInvoiceNumber(merchantInvoiceNumber);
            payment.setAmount(payableAmount);
            payment.setStatus(PaymentStatus.PENDING);

            paymentRepository.save(payment);

            return bkashURL;
        } catch (Exception e) {
            throw new RuntimeException("Failed to parse create payment response", e);
        }
    }

    @Override
    public UUID getOrderIdByPaymentId(String paymentID) {
        return paymentRepository.findByPaymentIntentId(paymentID)
                .map(Payment::getOrderId)
                .orElse(null);
    }

    @Override
    @Transactional
    public void updatePaymentStatus(String paymentID, CreatePaymentResponse result, boolean success) {
        paymentRepository.findByPaymentIntentId(paymentID).ifPresent(payment -> {
            if (success && result != null) {
                payment.setTransactionId(result.getTrxID());
                payment.setMerchantInvoiceNumber(result.getMerchantInvoiceNumber());
                payment.setStatus(PaymentStatus.COMPLETED);
            } else if (payment.getStatus() != PaymentStatus.COMPLETED && payment.getStatus() != PaymentStatus.REFUNDED) {
                payment.setStatus(PaymentStatus.FAILED);
            }
            paymentRepository.save(payment);
        });
    }

    /**
     * Step 2: Execute payment after user completes on bKash side
     */
    @Override
    public CreatePaymentResponse execute(String paymentID) {
        HttpHeaders headers = authHeaders();

        Map<String, String> body = Map.of("paymentID", paymentID);

        String responseBody = bkashWebClient.post()
                .uri(config.getBaseUrl() + "/execute")
                .headers(httpHeaders -> httpHeaders.addAll(headers))
                .bodyValue(body)
                .retrieve()
                .bodyToMono(String.class)
                .block();

        log.debug("bKash execute payment response: {}", responseBody);
        try {
            JsonNode node = objectMapper.readTree(responseBody);

            return CreatePaymentResponse.builder()
                    .paymentID(node.path("paymentID").asString())
                    .trxID(node.path("trxID").asString())
                    .transactionStatus(node.path("transactionStatus").asString())
                    .amount(node.path("amount").asString())
                    .currency(node.path("currency").asString())
                    .merchantInvoiceNumber(node.path("merchantInvoiceNumber").asString())
                    .statusCode(node.path("statusCode").asString())
                    .statusMessage(node.path("statusMessage").asString())
                    .build();

        } catch (Exception e) {
            throw new RuntimeException("Failed to parse execute payment response", e);
        }
    }

    /**
     * Query latest payment metadata stored for an order
     */
    @Override
    @Transactional(readOnly = true)
    public Optional<PaymentSummaryResponse> findLatestByOrderId(UUID orderId, CustomUserDetails userDetails) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new EntityNotFoundException("Order not found with id: " + orderId));

        if (userDetails != null && !isOwner(order.getUser().getId(), userDetails)
                && !hasPermission(List.of(SUPER_ADMIN_ACCESS.getValue(), ADMIN_ACCESS.getValue()), userDetails)) {
            throwAccessException(order.getUser().getId(), userDetails.getId(), "Order", order.getId());
        }

        return paymentRepository.findTopByOrderIdOrderByCreatedAtDesc(orderId)
                .map(PaymentSummaryResponse::new);
    }

    /**
     * Query payment status
     */
    @Override
    public JsonNode findByPaymentId(String paymentId) {
        HttpHeaders headers = authHeaders();

        String responseBody = bkashWebClient.get()
                .uri(config.getBaseUrl() + "/payment/status?paymentID=" + paymentId)
                .headers(httpHeaders -> httpHeaders.addAll(headers))
                .retrieve()
                .bodyToMono(String.class)
                .block();

        try {
            return objectMapper.readTree(responseBody);
        } catch (Exception e) {
            throw new RuntimeException("Failed to query payment", e);
        }
    }

    /**
     * Refund a payment
     */
    @Override
    @Transactional
    public JsonNode refundPayment(String paymentID, String trxID, String amount, String reason) {
        if (paymentID == null || paymentID.isBlank() || trxID == null || trxID.isBlank()) {
            throw new ValidationException("Payment ID and Transaction ID are required for refund");
        }

        BigDecimal refundAmount;
        try {
            refundAmount = new BigDecimal(amount);
        } catch (Exception e) {
            throw new ValidationException("Invalid refund amount");
        }
        if (refundAmount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ValidationException("Refund amount must be positive");
        }

        Payment payment = paymentRepository.findByPaymentIntentId(paymentID)
                .orElseThrow(() -> new EntityNotFoundException("Payment not found with paymentID: " + paymentID));

        if (!trxID.equals(payment.getTransactionId())) {
            throw new ValidationException("Transaction ID does not match payment record");
        }
        if (payment.getStatus() != PaymentStatus.COMPLETED) {
            throw new ValidationException("Only completed payments can be refunded");
        }
        if (refundAmount.compareTo(payment.getAmount()) > 0) {
            throw new ValidationException("Refund amount cannot exceed original payment amount");
        }

        Order order = orderRepository.findById(payment.getOrderId())
                .orElseThrow(() -> new EntityNotFoundException("Order not found for payment: " + payment.getOrderId()));
        if (order.getStatus() == OrderStatus.REFUNDED) {
            throw new ValidationException("Order is already refunded");
        }

        HttpHeaders headers = authHeaders();

        Map<String, String> body = Map.of(
                "paymentID", paymentID,
                "trxID", trxID,
                "amount", refundAmount.setScale(2, RoundingMode.HALF_UP).toString(),
                "reason", reason != null && !reason.isBlank() ? reason : "Customer request",
                "sku", "refund"
        );

        String responseBody = bkashWebClient.post()
                .uri(config.getBaseUrl() + "/payment/refund")
                .headers(httpHeaders -> httpHeaders.addAll(headers))
                .bodyValue(body)
                .retrieve()
                .bodyToMono(String.class)
                .block();

        try {
            JsonNode result = objectMapper.readTree(responseBody);
            if (!"0000".equals(result.path("statusCode").asString())) {
                throw new RuntimeException("bKash refund failed: " + result.path("statusMessage").asString());
            }
            payment.setStatus(PaymentStatus.REFUNDED);
            paymentRepository.save(payment);
            return result;
        } catch (RuntimeException e) {
            throw e;
        } catch (Exception e) {
            throw new RuntimeException("Failed to refund payment", e);
        }
    }

    private HttpHeaders authHeaders() {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("Accept", "application/json");
        headers.set("Authorization", tokenService.getValidToken());
        headers.set("X-APP-Key", config.getAppKey());
        return headers;
    }
}
