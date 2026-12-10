package com.example.ecom.payment.controller;

import com.example.ecom.common.config.SecurityConfig;
import com.example.ecom.common.enums.Permission;
import com.example.ecom.common.enums.UserStatus;
import com.example.ecom.common.exception.GlobalExceptionHandler;
import com.example.ecom.common.service.JwtService;
import com.example.ecom.order.service.OrderService;
import com.example.ecom.payment.config.BkashConfigProperties;
import com.example.ecom.payment.service.PaymentService;
import com.example.ecom.test.MockMvcSecurityTestConfig;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = PaymentController.class)
@Import({SecurityConfig.class, GlobalExceptionHandler.class, JwtService.class, MockMvcSecurityTestConfig.class})
class PaymentControllerWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private PaymentService paymentService;

    @MockitoBean
    private OrderService orderService;

    @MockitoBean
    private BkashConfigProperties bkashConfig;

    @MockitoBean
    private UserDetailsService userDetailsService;

    @Test
    void queryAndRefund_enforceAdminPreAuthorizeViaHttpSecurityChain() throws Exception {
        String customerToken = MockMvcSecurityTestConfig.mintAccessToken(jwtService, UUID.randomUUID(), UserStatus.ACTIVE);
        String adminToken = MockMvcSecurityTestConfig.mintAccessToken(
                jwtService, UUID.randomUUID(), UserStatus.ACTIVE, Permission.ADMIN_ACCESS
        );

        // Unauthenticated -> 401 ApiResponse JSON
        mockMvc.perform(get("/payment/query/TR001"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.global[0]").value("Full authentication is required to access this resource"));

        // Customer without ADMIN_ACCESS / SUPER_ADMIN_ACCESS -> 403 Permission Denied
        mockMvc.perform(get("/payment/query/TR001")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.global[0]").value("Permission Denied"));

        mockMvc.perform(post("/payment/refund")
                        .param("paymentID", "P1")
                        .param("trxID", "T1")
                        .param("amount", "100")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.global[0]").value("Permission Denied"));

        // Admin -> 200 ApiResponse envelope
        JsonNode node = JsonMapper.builder().build().readTree("{\"statusCode\":\"0000\"}");
        when(paymentService.findByPaymentId("TR001")).thenReturn(node);
        when(paymentService.refundPayment(any(), any(), any(), any())).thenReturn(node);

        mockMvc.perform(get("/payment/query/TR001")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.statusCode").value("0000"));

        mockMvc.perform(post("/payment/refund")
                        .param("paymentID", "P1")
                        .param("trxID", "T1")
                        .param("amount", "100")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Refund processed"));
    }

    @Test
    void callback_isPermitAllAndRedirectsOnMissingOrder() throws Exception {
        when(paymentService.getOrderIdByPaymentId("missing-id")).thenReturn(null);
        when(bkashConfig.getFrontendFailUrl()).thenReturn("http://localhost:5173/payment-failed");

        mockMvc.perform(get("/payment/callback")
                        .param("paymentID", "missing-id")
                        .param("status", "success"))
                .andExpect(status().is3xxRedirection())
                .andExpect(header().string("Location", "http://localhost:5173/payment-failed?reason=not_found"));
    }
}
