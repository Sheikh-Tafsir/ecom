package com.example.ecom.user.controller;

import com.example.ecom.common.config.SecurityConfig;
import com.example.ecom.common.enums.Permission;
import com.example.ecom.common.enums.UserStatus;
import com.example.ecom.common.exception.GlobalExceptionHandler;
import com.example.ecom.common.service.JwtService;
import com.example.ecom.common.service.MessageService;
import com.example.ecom.order.controller.InternalOrderController;
import com.example.ecom.order.dto.OrderDeliveryParticipantsResponse;
import com.example.ecom.order.enums.OrderStatus;
import com.example.ecom.order.service.OrderService;
import com.example.ecom.order.service.OrderTrackingService;
import com.example.ecom.test.MockMvcSecurityTestConfig;
import com.example.ecom.user.user.controller.InternalUserController;
import com.example.ecom.user.user.controller.UserController;
import com.example.ecom.user.user.dto.InternalUserAccessResponse;
import com.example.ecom.user.user.dto.UserSearchResponse;
import com.example.ecom.user.user.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageImpl;
import org.springframework.http.MediaType;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {UserController.class, InternalOrderController.class, InternalUserController.class})
@Import({SecurityConfig.class, GlobalExceptionHandler.class, JwtService.class, MockMvcSecurityTestConfig.class})
class UserAndInternalControllersWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @Value("${app.internal.service-key}")
    private String internalKey;

    @MockitoBean
    private UserService userService;

    @MockitoBean
    private OrderService orderService;

    @MockitoBean
    private OrderTrackingService orderTrackingService;

    @MockitoBean
    private MessageService messageService;

    @MockitoBean
    private UserDetailsService userDetailsService;

    @BeforeEach
    void setupMessages() {
        when(messageService.get(anyString(), any())).thenReturn("ok");
    }

    @Test
    void usersEndpoint_requiresAuthRoleAndValidatesInputs() throws Exception {
        UUID targetUserId = UUID.randomUUID();
        mockMvc.perform(get("/users"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.global[0]").value("Full authentication is required to access this resource"));

        String customerToken = MockMvcSecurityTestConfig.mintAccessToken(jwtService, UUID.randomUUID(), UserStatus.ACTIVE);
        String adminToken = MockMvcSecurityTestConfig.mintAccessToken(
                jwtService, UUID.randomUUID(), UserStatus.ACTIVE, Permission.ADMIN_ACCESS
        );
        String superAdminToken = MockMvcSecurityTestConfig.mintAccessToken(
                jwtService, UUID.randomUUID(), UserStatus.ACTIVE, Permission.SUPER_ADMIN_ACCESS
        );

        // Non-admin -> 403 Permission Denied; ADMIN_ACCESS without SUPER_ADMIN_ACCESS -> 403 on update/delete
        mockMvc.perform(get("/users").header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.global[0]").value("Permission Denied"));

        mockMvc.perform(get("/users/staff/admins").header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.global[0]").value("Permission Denied"));

        mockMvc.perform(get("/users/staff/delivery-men").header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.global[0]").value("Permission Denied"));

        mockMvc.perform(put("/users/" + targetUserId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"SUSPENDED\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.global[0]").value("Permission Denied"));

        mockMvc.perform(delete("/users/" + targetUserId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.global[0]").value("Permission Denied"));

        when(userService.findAll(any(), any(), any(), any())).thenReturn(new PageImpl<>(List.of()));

        mockMvc.perform(get("/users").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("ok"));

        mockMvc.perform(get("/users").header("Authorization", "Bearer " + superAdminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("ok"));

        // Malformed JSON payload and invalid UUID path param -> 400
        mockMvc.perform(get("/users/not-a-uuid")
                        .header("Authorization", "Bearer " + superAdminToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.global[0]").value("Invalid parameter value"));

        mockMvc.perform(put("/users/" + targetUserId)
                        .header("Authorization", "Bearer " + superAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{invalid-json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.global[0]").value("Invalid request body"));

        // Valid UpdateUserRequest delegates to service -> 200 ApiResponse
        mockMvc.perform(put("/users/" + targetUserId)
                        .header("Authorization", "Bearer " + superAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"SUSPENDED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("ok"));

        verify(userService).update(eq(targetUserId), any());
    }

    @Test
    void internalEndpoints_rejectMissingOrWrongServiceKeyAndAcceptValidKey() throws Exception {
        UUID orderId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();

        // Missing or spoofed header -> 403
        mockMvc.perform(get("/internal/orders/" + orderId + "/tracking-access")
                        .param("userId", userId.toString()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errors.global[0]").value("Permission Denied"));

        mockMvc.perform(get("/internal/orders/" + orderId + "/delivery-participants")
                        .header("X-Internal-Service-Key", "wrong-key"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/internal/users/batch")
                        .header("X-Internal-Service-Key", "wrong-key")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("[\"" + userId + "\"]"))
                .andExpect(status().isForbidden());

        // Empty batch fails @NotEmpty validation -> ConstraintViolationException mapped to 422
        mockMvc.perform(post("/internal/users/batch")
                        .header("X-Internal-Service-Key", internalKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("[]"))
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.errors.global[0]").value("Validation failed"));

        // Valid service key -> 200 ApiResponse
        when(orderTrackingService.hasTrackingAccess(orderId, userId)).thenReturn(true);
        when(orderService.getDeliveryParticipants(orderId))
                .thenReturn(new OrderDeliveryParticipantsResponse(orderId, userId, "Alice", null, null, OrderStatus.SHIPPED, false));
        when(userService.findUserAccessById(userId))
                .thenReturn(new InternalUserAccessResponse(userId, "User", null, true, Set.of("ORDER_VIEW")));
        when(userService.findAllByIds(any()))
                .thenReturn(List.of(new UserSearchResponse(userId, "Alice", null)));

        mockMvc.perform(get("/internal/orders/" + orderId + "/tracking-access")
                        .param("userId", userId.toString())
                        .header("X-Internal-Service-Key", internalKey))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value(true));

        mockMvc.perform(get("/internal/orders/" + orderId + "/delivery-participants")
                        .header("X-Internal-Service-Key", internalKey))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.orderId").value(orderId.toString()));

        mockMvc.perform(get("/internal/users/" + userId + "/access")
                        .header("X-Internal-Service-Key", internalKey))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.active").value(true));

        mockMvc.perform(post("/internal/users/batch")
                        .header("X-Internal-Service-Key", internalKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("[\"" + userId + "\"]"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].name").value("Alice"));
    }
}
