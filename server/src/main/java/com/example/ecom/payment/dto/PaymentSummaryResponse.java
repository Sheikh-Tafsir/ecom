package com.example.ecom.payment.dto;

import com.example.ecom.payment.enums.PaymentStatus;
import com.example.ecom.payment.model.Payment;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record PaymentSummaryResponse(
        UUID id,
        UUID orderId,
        String paymentIntentId,
        String transactionId,
        String merchantInvoiceNumber,
        BigDecimal amount,
        PaymentStatus status,
        Instant createdAt,
        Instant updatedAt
) {
    public PaymentSummaryResponse(Payment payment) {
        this(
                payment.getId(),
                payment.getOrderId(),
                payment.getPaymentIntentId(),
                payment.getTransactionId(),
                payment.getMerchantInvoiceNumber(),
                payment.getAmount(),
                payment.getStatus(),
                payment.getCreatedAt(),
                payment.getUpdatedAt()
        );
    }
}
