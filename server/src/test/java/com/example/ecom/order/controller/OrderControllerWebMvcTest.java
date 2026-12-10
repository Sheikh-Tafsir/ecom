package com.example.ecom.order.controller;

import com.example.ecom.common.config.SecurityConfig;
import com.example.ecom.common.enums.Permission;
import com.example.ecom.common.enums.UserStatus;
import com.example.ecom.common.exception.GlobalExceptionHandler;
import com.example.ecom.common.service.JwtService;
import com.example.ecom.common.service.MessageService;
import com.example.ecom.order.dto.OrderListResponse;
import com.example.ecom.order.dto.OrderResponse;
import com.example.ecom.order.enums.OrderStatus;
import com.example.ecom.order.enums.PaymentMethod;
import com.example.ecom.order.service.OrderService;
import com.example.ecom.order.service.OrderTrackingService;
import com.example.ecom.order.validator.OrderValidator;
import com.example.ecom.test.MockMvcSecurityTestConfig;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.cache.CacheManager;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageImpl;
import org.springframework.http.MediaType;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

import static com.example.ecom.common.utils.CacheConstants.CACHE_REVOKED_ACCESS_TOKENS;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = OrderController.class)
@Import({SecurityConfig.class, GlobalExceptionHandler.class, JwtService.class, MockMvcSecurityTestConfig.class})
class OrderControllerWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private CacheManager cacheManager;

    @MockitoBean
    private OrderValidator orderValidator;

    @MockitoBean
    private OrderService orderService;

    @MockitoBean
    private OrderTrackingService orderTrackingService;

    @MockitoBean
    private MessageService messageService;

    @MockitoBean
    private UserDetailsService userDetailsService;

    @BeforeEach
    void clearCachesAndStubs() {
        Objects.requireNonNull(cacheManager.getCache(CACHE_REVOKED_ACCESS_TOKENS)).clear();
        when(messageService.get(anyString(), any())).thenReturn("ok");
    }

    @Test
    void orders_withoutAuthorization_returns401() throws Exception {
        mockMvc.perform(get("/orders"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.global[0]").value("Full authentication is required to access this resource"));
    }

    @Test
    void orders_withRevokedJtiOrRevokedUserSession_returns401() throws Exception {
        UUID userId = UUID.randomUUID();
        String token = MockMvcSecurityTestConfig.mintAccessToken(jwtService, userId, UserStatus.ACTIVE);
        String jti = jwtService.parseAccessTokenClaims(token).getId();

        Objects.requireNonNull(cacheManager.getCache(CACHE_REVOKED_ACCESS_TOKENS)).put(jti, Boolean.TRUE);
        mockMvc.perform(get("/orders").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.global[0]").value("Access token has been revoked"));

        Objects.requireNonNull(cacheManager.getCache(CACHE_REVOKED_ACCESS_TOKENS)).clear();
        Objects.requireNonNull(cacheManager.getCache(CACHE_REVOKED_ACCESS_TOKENS))
                .put("user:" + userId, System.currentTimeMillis() + 5000L);
        mockMvc.perform(get("/orders").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.global[0]").value("Session has been revoked"));
    }

    @Test
    void orders_withSuspendedStatusJwt_returns401() throws Exception {
        String token = MockMvcSecurityTestConfig.mintAccessToken(jwtService, UUID.randomUUID(), UserStatus.SUSPENDED);
        mockMvc.perform(get("/orders").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.global[0]").value("User is not active"));
    }

    @Test
    void orders_withValidJwt_returnsApiResponseAndIsoUtcInstant() throws Exception {
        UUID orderId = UUID.randomUUID();
        Instant createdAt = Instant.parse("2026-12-10T05:00:00Z");
        OrderResponse orderResponse = new OrderResponse(
                orderId, UUID.randomUUID(), "Alice", UUID.randomUUID(), "Courier", null,
                new BigDecimal("500.00"), OrderStatus.PENDING, "Alice", "Dhaka Road 1",
                23.81, 90.41, "01711111111", Set.of(), List.of(),
                PaymentMethod.CASH_ON_DELIVERY, false, createdAt, createdAt
        );
        when(orderService.findAll(any(), any(), any(), any(), any(), any()))
                .thenReturn(new PageImpl<>(List.of(new OrderListResponse(
                        orderId, UUID.randomUUID(), "Alice", null, null, null,
                        new BigDecimal("500.00"), OrderStatus.PENDING,
                        PaymentMethod.CASH_ON_DELIVERY, false, createdAt, createdAt
                ))));
        when(orderService.findById(any(), any())).thenReturn(orderResponse);

        String token = MockMvcSecurityTestConfig.mintAccessToken(jwtService, UUID.randomUUID(), UserStatus.ACTIVE);

        mockMvc.perform(get("/orders").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].id").value(orderId.toString()))
                .andExpect(jsonPath("$.data.content[0].createdAt").value("2026-12-10T05:00:00Z"))
                .andExpect(jsonPath("$.message").value("ok"));

        mockMvc.perform(get("/orders/" + orderId).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(orderId.toString()))
                .andExpect(jsonPath("$.data.createdAt").value("2026-12-10T05:00:00Z"))
                .andExpect(jsonPath("$.message").value("ok"));
    }

    @Test
    void staffOrderEndpoints_enforceControllerPreAuthorizeAndMethodNotAllowedReturns405() throws Exception {
        UUID orderId = UUID.randomUUID();
        UUID courierId = UUID.randomUUID();
        String customerToken = MockMvcSecurityTestConfig.mintAccessToken(jwtService, UUID.randomUUID(), UserStatus.ACTIVE);
        String courierToken = MockMvcSecurityTestConfig.mintAccessToken(
                jwtService, UUID.randomUUID(), UserStatus.ACTIVE, Permission.DELIVERY_MAN_ACCESS
        );

        mockMvc.perform(patch("/orders/" + orderId + "/status")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"SHIPPED\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.global[0]").value("Permission Denied"));

        mockMvc.perform(put("/orders/" + orderId + "/delivery-man")
                        .header("Authorization", "Bearer " + courierToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"deliveryManId\":\"" + courierId + "\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.global[0]").value("Permission Denied"));

        mockMvc.perform(put("/orders/" + orderId + "/location")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"lat\":23.81,\"lng\":90.41}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.global[0]").value("Permission Denied"));

        mockMvc.perform(delete("/orders/" + orderId)
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.errors.global[0]").value("HTTP method not allowed"));
    }

    @Test
    void createAndFilterValidation_returns422And400Respectively() throws Exception {
        String token = MockMvcSecurityTestConfig.mintAccessToken(jwtService, UUID.randomUUID(), UserStatus.ACTIVE);

        mockMvc.perform(post("/orders")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[],\"phone\":\"123\",\"address\":\"abc\"}"))
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.errors.items").exists())
                .andExpect(jsonPath("$.errors.phone").exists());

        String futureDate = LocalDate.now().plusDays(10).toString();
        mockMvc.perform(get("/orders")
                        .param("fromDate", futureDate)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/orders/not-a-uuid")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.global[0]").value("Invalid parameter value"));
    }
}
