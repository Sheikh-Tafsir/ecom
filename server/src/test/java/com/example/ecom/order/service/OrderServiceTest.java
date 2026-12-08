package com.example.ecom.order.service;

import com.example.ecom.common.dto.CustomUserDetails;
import com.example.ecom.order.enums.PaymentMethod;
import com.example.ecom.order.model.Order;
import com.example.ecom.user.user.model.User;
import com.example.ecom.common.service.IdempotencyService;
import com.example.ecom.order.dto.CreateOrderRequest;
import com.example.ecom.order.dto.CreateOrderResponse;
import com.example.ecom.order.repository.OrderRepository;
import com.example.ecom.product.product.service.ProductService;
import com.example.ecom.user.user.service.UserService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

    @Mock
    private OrderRepository orderRepository;

    @Mock
    private UserService userService;

    @Mock
    private ProductService productService;

    @Mock
    private IdempotencyService idempotencyService;

    @Mock
    private com.example.ecom.order.repository.OrderStatusHistoryRepository orderStatusHistoryRepository;

    @Mock
    private com.example.ecom.common.service.MessageService messageService;

    @Mock
    private com.example.ecom.product.stock.service.StockService stockService;

    @Mock
    private com.example.ecom.common.service.notification.NotificationService notificationService;

    @Mock
    private com.example.ecom.common.service.mail.MailEventPublisher mailEventPublisher;

    @Mock
    private OrderTrackingService orderTrackingService;

    @Mock
    private OrderDeliveryChatClient orderDeliveryChatClient;

    @InjectMocks
    private OrderService orderService;

    private static final UUID USER_ID   = UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID ORDER_ID  = UUID.fromString("00000000-0000-0000-0000-000000000100");
    private static final UUID PRODUCT_ID = UUID.fromString("00000000-0000-0000-0000-000000000010");

    @Test
    void createOrder_withNoItems_shouldSaveEmptyOrder() {
        // Arrange
        User user = new User();
        user.setId(USER_ID);
        user.setName("Test User");
        CustomUserDetails userDetails = new CustomUserDetails(USER_ID, "test@example.com", true, java.util.List.of());

        CreateOrderRequest request = new CreateOrderRequest(
                new ArrayList<>(), "Test Receiver", "01234567890", "Test Address 12345", PaymentMethod.CASH_ON_DELIVERY
        );

        when(userService.findByIdHelper(USER_ID)).thenReturn(user);
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> {
            Order order = invocation.getArgument(0);
            order.setId(ORDER_ID);
            return order;
        });

        // Act
        CreateOrderResponse response = orderService.create(request, "idempotency-key", userDetails);

        // Assert
        assertNotNull(response);
        verify(orderRepository, times(1)).save(any(Order.class));
    }

    @Test
    void createOrder_withItems_shouldReserveStock() {
        // Arrange
        User user = new User();
        user.setId(USER_ID);
        user.setName("Test User");
        CustomUserDetails userDetails = new CustomUserDetails(USER_ID, "test@example.com", true, java.util.List.of());

        com.example.ecom.product.product.model.Product product = new com.example.ecom.product.product.model.Product();
        product.setId(PRODUCT_ID);
        product.setPrice(new java.math.BigDecimal("50.00"));
        product.setQuantity(20);

        com.example.ecom.order.dto.CreateOrderItemRequest itemRequest =
                new com.example.ecom.order.dto.CreateOrderItemRequest(PRODUCT_ID, 2);

        CreateOrderRequest request = new CreateOrderRequest(
                java.util.List.of(itemRequest), "Test Receiver", "01234567890", "Test Address 12345", PaymentMethod.CASH_ON_DELIVERY
        );

        when(userService.findByIdHelper(USER_ID)).thenReturn(user);
        when(productService.findByIdHelper(PRODUCT_ID)).thenReturn(product);
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> {
            Order order = invocation.getArgument(0);
            order.setId(ORDER_ID);
            return order;
        });

        // Act
        CreateOrderResponse response = orderService.create(request, "idempotency-key", userDetails);

        // Assert
        assertNotNull(response);
        verify(productService, times(1)).decreaseForOrder(product, 2);
    }

    @Test
    void cancelOrder_shouldRestoreStock() {
        // Arrange
        User user = new User();
        user.setId(USER_ID);
        CustomUserDetails userDetails = new CustomUserDetails(USER_ID, "test@example.com", true, java.util.List.of());

        com.example.ecom.product.product.model.Product product = new com.example.ecom.product.product.model.Product();
        product.setId(PRODUCT_ID);
        product.setPrice(new java.math.BigDecimal("50.00"));

        Order order = new Order();
        order.setId(ORDER_ID);
        order.setUser(user);
        order.setStatus(com.example.ecom.order.enums.OrderStatus.PENDING);
        order.addItem(product, 3);

        when(orderRepository.findById(ORDER_ID)).thenReturn(java.util.Optional.of(order));
        when(userService.findByIdHelper(USER_ID)).thenReturn(user);
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));

        // Act
        var response = orderService.cancel(ORDER_ID, userDetails);

        // Assert
        assertNotNull(response);
        verify(productService, times(1)).increaseQuantity(product, 3);
    }

    @Test
    void findById_deliveryManForShippedOrder_returnsOrder() {
        User owner = new User();
        owner.setId(USER_ID);
        owner.setName("Buyer");

        Order order = new Order();
        order.setId(ORDER_ID);
        order.setUser(owner);
        order.setStatus(com.example.ecom.order.enums.OrderStatus.SHIPPED);

        UUID deliveryId = UUID.randomUUID();
        CustomUserDetails deliveryDetails = new CustomUserDetails(
                deliveryId,
                "delivery@example.com",
                true,
                java.util.List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority(
                        com.example.ecom.common.enums.Permission.DELIVERY_MAN_ACCESS.getValue()))
        );

        when(orderRepository.findDetailsById(ORDER_ID)).thenReturn(java.util.Optional.of(order));

        var response = orderService.findById(ORDER_ID, deliveryDetails);

        assertNotNull(response);
        verify(orderRepository).findDetailsById(ORDER_ID);
    }

    @Test
    void updateStatus_toShipped_notifiesCustomerAndSendsEmail() {
        User owner = new User();
        owner.setId(USER_ID);
        owner.setName("Buyer");
        owner.setEmail("buyer@example.com");

        Order order = new Order();
        order.setId(ORDER_ID);
        order.setUser(owner);
        User existingCourier = new User();
        existingCourier.setId(UUID.randomUUID());
        existingCourier.setName("Assigned Courier");
        order.setDeliveryMan(existingCourier);
        order.setStatus(com.example.ecom.order.enums.OrderStatus.ACCEPTED);

        UUID adminId = UUID.randomUUID();
        User admin = new User();
        admin.setId(adminId);
        CustomUserDetails adminDetails = new CustomUserDetails(
                adminId,
                "admin@example.com",
                true,
                java.util.List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority(
                        com.example.ecom.common.enums.Permission.ADMIN_ACCESS.getValue()))
        );

        when(orderRepository.findById(ORDER_ID)).thenReturn(java.util.Optional.of(order));
        when(userService.findByIdHelper(adminId)).thenReturn(admin);
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        var response = orderService.updateStatus(
                ORDER_ID,
                new com.example.ecom.order.dto.UpdateOrderStatusRequest(com.example.ecom.order.enums.OrderStatus.SHIPPED, "Dispatched via courier"),
                adminDetails
        );

        assertNotNull(response);
        verify(notificationService).sendToUser(
                eq(USER_ID),
                contains("Shipped"),
                eq(com.example.ecom.common.enums.NotificationType.INFO),
                eq("/orders/" + ORDER_ID)
        );
        verify(mailEventPublisher).send(any(com.example.ecom.common.dto.MailMessageDto.class));
        verify(orderDeliveryChatClient).syncOrderDeliveryChat(order, existingCourier.getId(), adminId);
    }

    @Test
    void updateStatus_toShippedWithoutCourier_throwsValidationException() {
        Order order = new Order();
        order.setId(ORDER_ID);
        order.setUser(new User());
        order.setStatus(com.example.ecom.order.enums.OrderStatus.ACCEPTED);

        UUID adminId = UUID.randomUUID();
        CustomUserDetails adminDetails = new CustomUserDetails(
                adminId, "admin@example.com", true,
                List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority(
                        com.example.ecom.common.enums.Permission.ADMIN_ACCESS.getValue()))
        );

        when(orderRepository.findById(ORDER_ID)).thenReturn(Optional.of(order));

        assertThrows(jakarta.validation.ValidationException.class, () -> orderService.updateStatus(
                ORDER_ID,
                new com.example.ecom.order.dto.UpdateOrderStatusRequest(com.example.ecom.order.enums.OrderStatus.SHIPPED, "No courier"),
                adminDetails
        ));
    }

    @Test
    void updateStatus_toRefundedWhenUnpaid_throwsValidationException() {
        Order order = new Order();
        order.setId(ORDER_ID);
        order.setUser(new User());
        order.setPaid(false);
        order.setStatus(com.example.ecom.order.enums.OrderStatus.RETURNED);

        UUID adminId = UUID.randomUUID();
        CustomUserDetails adminDetails = new CustomUserDetails(
                adminId, "admin@example.com", true,
                List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority(
                        com.example.ecom.common.enums.Permission.ADMIN_ACCESS.getValue()))
        );

        when(orderRepository.findById(ORDER_ID)).thenReturn(Optional.of(order));

        assertThrows(jakarta.validation.ValidationException.class, () -> orderService.updateStatus(
                ORDER_ID,
                new com.example.ecom.order.dto.UpdateOrderStatusRequest(com.example.ecom.order.enums.OrderStatus.REFUNDED, "Refund"),
                adminDetails
        ));
    }

    @Test
    void updateStatus_toCancelledByAdmin_throwsValidationException() {
        Order order = new Order();
        order.setId(ORDER_ID);
        order.setUser(new User());
        order.setStatus(com.example.ecom.order.enums.OrderStatus.PENDING);

        CustomUserDetails adminDetails = new CustomUserDetails(
                UUID.randomUUID(), "admin@example.com", true,
                List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority(
                        com.example.ecom.common.enums.Permission.ADMIN_ACCESS.getValue()))
        );

        when(orderRepository.findById(ORDER_ID)).thenReturn(Optional.of(order));

        assertThrows(jakarta.validation.ValidationException.class, () -> orderService.updateStatus(
                ORDER_ID,
                new com.example.ecom.order.dto.UpdateOrderStatusRequest(com.example.ecom.order.enums.OrderStatus.CANCELLED, "Cancel"),
                adminDetails
        ));
    }

    @Test
    void updateStatus_deliveryManOnUnassignedOrder_throwsAccessDenied() {
        Order order = new Order();
        order.setId(ORDER_ID);
        order.setUser(new User());
        order.setStatus(com.example.ecom.order.enums.OrderStatus.SHIPPED);

        CustomUserDetails deliveryDetails = new CustomUserDetails(
                UUID.randomUUID(), "delivery@example.com", true,
                List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority(
                        com.example.ecom.common.enums.Permission.DELIVERY_MAN_ACCESS.getValue()))
        );

        when(orderRepository.findById(ORDER_ID)).thenReturn(Optional.of(order));

        assertThrows(org.springframework.security.access.AccessDeniedException.class, () -> orderService.updateStatus(
                ORDER_ID,
                new com.example.ecom.order.dto.UpdateOrderStatusRequest(com.example.ecom.order.enums.OrderStatus.DELIVERED, "Delivered"),
                deliveryDetails
        ));
    }

    @Test
    void acceptOrderForPrepayment_cancelledOrder_throwsValidationException() {
        Order order = new Order();
        order.setId(ORDER_ID);
        order.setStatus(com.example.ecom.order.enums.OrderStatus.CANCELLED);

        when(orderRepository.findById(ORDER_ID)).thenReturn(Optional.of(order));

        assertThrows(jakarta.validation.ValidationException.class, () -> orderService.acceptOrderForPrepayment(ORDER_ID));
    }

    @Test
    void updateStatus_toAccepted_sendsApprovalNotificationAndOrderLink() {
        User owner = new User();
        owner.setId(USER_ID);
        owner.setName("Buyer");
        owner.setEmail("buyer@example.com");

        Order order = new Order();
        order.setId(ORDER_ID);
        order.setUser(owner);
        order.setStatus(com.example.ecom.order.enums.OrderStatus.PENDING);

        UUID adminId = UUID.randomUUID();
        User admin = new User();
        admin.setId(adminId);
        CustomUserDetails adminDetails = new CustomUserDetails(
                adminId,
                "admin@example.com",
                true,
                List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority(
                        com.example.ecom.common.enums.Permission.ADMIN_ACCESS.getValue()))
        );

        when(orderRepository.findById(ORDER_ID)).thenReturn(Optional.of(order));
        when(userService.findByIdHelper(adminId)).thenReturn(admin);
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        orderService.updateStatus(
                ORDER_ID,
                new com.example.ecom.order.dto.UpdateOrderStatusRequest(com.example.ecom.order.enums.OrderStatus.ACCEPTED, "Approved"),
                adminDetails
        );

        verify(notificationService).sendToUser(
                eq(USER_ID),
                contains("has been approved"),
                eq(com.example.ecom.common.enums.NotificationType.SUCCESS),
                eq("/orders/" + ORDER_ID)
        );
        verify(mailEventPublisher).send(any(com.example.ecom.common.dto.MailMessageDto.class));
    }

    @Test
    void updateStatus_toShippedWithDeliveryMan_assignsCourierAndSyncsDeliveryChat() {
        User owner = new User();
        owner.setId(USER_ID);
        owner.setName("Buyer");

        UUID courierId = UUID.randomUUID();
        com.example.ecom.user.user.model.Role courierRole = new com.example.ecom.user.user.model.Role();
        courierRole.setPermissions(java.util.Set.of(com.example.ecom.common.enums.Permission.DELIVERY_MAN_ACCESS));
        User courier = new User();
        courier.setId(courierId);
        courier.setName("David Courier");
        courier.setStatus(com.example.ecom.common.enums.UserStatus.ACTIVE);
        courier.setRoles(java.util.Set.of(courierRole));

        Order order = new Order();
        order.setId(ORDER_ID);
        order.setUser(owner);
        User existingCourier = new User();
        existingCourier.setId(UUID.randomUUID());
        existingCourier.setName("Assigned Courier");
        order.setDeliveryMan(existingCourier);
        order.setStatus(com.example.ecom.order.enums.OrderStatus.ACCEPTED);

        UUID adminId = UUID.randomUUID();
        User admin = new User();
        admin.setId(adminId);
        CustomUserDetails adminDetails = new CustomUserDetails(
                adminId,
                "admin@example.com",
                true,
                java.util.List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority(
                        com.example.ecom.common.enums.Permission.ADMIN_ACCESS.getValue()))
        );

        when(orderRepository.findById(ORDER_ID)).thenReturn(java.util.Optional.of(order));
        when(userService.findByIdHelper(courierId)).thenReturn(courier);
        when(userService.findByIdHelper(adminId)).thenReturn(admin);
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        var response = orderService.updateStatus(
                ORDER_ID,
                new com.example.ecom.order.dto.UpdateOrderStatusRequest(
                        com.example.ecom.order.enums.OrderStatus.SHIPPED,
                        "Out for delivery",
                        courierId
                ),
                adminDetails
        );

        org.junit.jupiter.api.Assertions.assertEquals(courierId, response.getDeliveryManId());
        org.junit.jupiter.api.Assertions.assertEquals("David Courier", response.getDeliveryManName());
        verify(orderDeliveryChatClient).syncOrderDeliveryChat(order, existingCourier.getId(), adminId);
    }

    @Test
    void assignDeliveryMan_reassignsCourierAndPassesPreviousDeliveryManId() {
        User owner = new User();
        owner.setId(USER_ID);

        UUID oldCourierId = UUID.randomUUID();
        User oldCourier = new User();
        oldCourier.setId(oldCourierId);
        oldCourier.setName("Old Courier");

        UUID newCourierId = UUID.randomUUID();
        com.example.ecom.user.user.model.Role courierRole = new com.example.ecom.user.user.model.Role();
        courierRole.setPermissions(java.util.Set.of(com.example.ecom.common.enums.Permission.DELIVERY_MAN_ACCESS));
        User newCourier = new User();
        newCourier.setId(newCourierId);
        newCourier.setName("New Courier");
        newCourier.setStatus(com.example.ecom.common.enums.UserStatus.ACTIVE);
        newCourier.setRoles(java.util.Set.of(courierRole));

        Order order = new Order();
        order.setId(ORDER_ID);
        order.setUser(owner);
        order.setDeliveryMan(oldCourier);
        order.setStatus(com.example.ecom.order.enums.OrderStatus.SHIPPED);

        UUID adminId = UUID.randomUUID();
        User admin = new User();
        admin.setId(adminId);
        CustomUserDetails adminDetails = new CustomUserDetails(
                adminId,
                "admin@example.com",
                true,
                java.util.List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority(
                        com.example.ecom.common.enums.Permission.ADMIN_ACCESS.getValue()))
        );

        when(orderRepository.findById(ORDER_ID)).thenReturn(java.util.Optional.of(order));
        when(userService.findByIdHelper(newCourierId)).thenReturn(newCourier);
        when(userService.findByIdHelper(adminId)).thenReturn(admin);
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        var response = orderService.assignDeliveryMan(
                ORDER_ID,
                new com.example.ecom.order.dto.AssignDeliveryManRequest(newCourierId, "Shift handover"),
                adminDetails
        );

        org.junit.jupiter.api.Assertions.assertEquals(newCourierId, response.getDeliveryManId());
        verify(orderDeliveryChatClient).syncOrderDeliveryChat(order, oldCourierId, adminId);
        verify(orderTrackingService).notifyOrderStatusUpdated(order, oldCourierId);
    }

    @Test
    void updateStatus_byOtherDeliveryManWhenAssigned_throwsAccessDenied() {
        User owner = new User();
        owner.setId(USER_ID);

        UUID assignedCourierId = UUID.randomUUID();
        User assignedCourier = new User();
        assignedCourier.setId(assignedCourierId);

        Order order = new Order();
        order.setId(ORDER_ID);
        order.setUser(owner);
        order.setDeliveryMan(assignedCourier);
        order.setStatus(com.example.ecom.order.enums.OrderStatus.SHIPPED);

        UUID otherCourierId = UUID.randomUUID();
        CustomUserDetails otherCourier = new CustomUserDetails(
                otherCourierId,
                "other@example.com",
                true,
                java.util.List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority(
                        com.example.ecom.common.enums.Permission.DELIVERY_MAN_ACCESS.getValue()))
        );

        when(orderRepository.findById(ORDER_ID)).thenReturn(java.util.Optional.of(order));

        org.junit.jupiter.api.Assertions.assertThrows(
                org.springframework.security.access.AccessDeniedException.class,
                () -> orderService.updateStatus(
                        ORDER_ID,
                        new com.example.ecom.order.dto.UpdateOrderStatusRequest(com.example.ecom.order.enums.OrderStatus.DELIVERED),
                        otherCourier
                )
        );
    }

    @Test
    void findById_deliveryManAccessOnAcceptedOrders_allowsAssignedAndDeniesUnassignedOrOther() {
        User owner = new User();
        owner.setId(USER_ID);
        owner.setName("Buyer");

        UUID assignedCourierId = UUID.randomUUID();
        User assignedCourier = new User();
        assignedCourier.setId(assignedCourierId);
        assignedCourier.setName("Assigned Courier");

        UUID otherCourierId = UUID.randomUUID();

        CustomUserDetails assignedDetails = new CustomUserDetails(
                assignedCourierId,
                "assigned@example.com",
                true,
                List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority(
                        com.example.ecom.common.enums.Permission.DELIVERY_MAN_ACCESS.getValue()))
        );
        CustomUserDetails otherDetails = new CustomUserDetails(
                otherCourierId,
                "other@example.com",
                true,
                List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority(
                        com.example.ecom.common.enums.Permission.DELIVERY_MAN_ACCESS.getValue()))
        );

        Order unassignedAccepted = new Order();
        unassignedAccepted.setId(ORDER_ID);
        unassignedAccepted.setUser(owner);
        unassignedAccepted.setStatus(com.example.ecom.order.enums.OrderStatus.ACCEPTED);

        when(orderRepository.findDetailsById(ORDER_ID)).thenReturn(Optional.of(unassignedAccepted));

        org.junit.jupiter.api.Assertions.assertThrows(
                org.springframework.security.access.AccessDeniedException.class,
                () -> orderService.findById(ORDER_ID, assignedDetails)
        );

        unassignedAccepted.setDeliveryMan(assignedCourier);
        var response = orderService.findById(ORDER_ID, assignedDetails);
        assertNotNull(response);

        org.junit.jupiter.api.Assertions.assertThrows(
                org.springframework.security.access.AccessDeniedException.class,
                () -> orderService.findById(ORDER_ID, otherDetails)
        );
    }

    @Test
    void findAll_deliveryMan_includesAcceptedOnNullOrAcceptedFilterAndFallsBackForPending() {
        UUID deliveryId = UUID.randomUUID();
        CustomUserDetails deliveryDetails = new CustomUserDetails(
                deliveryId,
                "delivery@example.com",
                true,
                List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority(
                        com.example.ecom.common.enums.Permission.DELIVERY_MAN_ACCESS.getValue()))
        );
        org.springframework.data.domain.Pageable pageable = org.springframework.data.domain.PageRequest.of(0, 10);
        when(orderRepository.findAllByStatus(any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(org.springframework.data.domain.Page.empty());

        orderService.findAll(null, null, null, null, deliveryDetails, pageable);
        verify(orderRepository).findAllByStatus(
                isNull(),
                eq(deliveryId),
                eq(List.of(
                        com.example.ecom.order.enums.OrderStatus.ACCEPTED,
                        com.example.ecom.order.enums.OrderStatus.SHIPPED,
                        com.example.ecom.order.enums.OrderStatus.DELIVERED,
                        com.example.ecom.order.enums.OrderStatus.RETURNED
                )),
                any(), any(), isNull(), any()
        );

        orderService.findAll(null, null, com.example.ecom.order.enums.OrderStatus.ACCEPTED, null, deliveryDetails, pageable);
        verify(orderRepository).findAllByStatus(
                isNull(),
                eq(deliveryId),
                eq(List.of(com.example.ecom.order.enums.OrderStatus.ACCEPTED)),
                any(), any(), isNull(), any()
        );

        orderService.findAll(null, null, com.example.ecom.order.enums.OrderStatus.PENDING, null, deliveryDetails, pageable);
        verify(orderRepository).findAllByStatus(
                isNull(),
                eq(deliveryId),
                eq(List.of(com.example.ecom.order.enums.OrderStatus.SHIPPED)),
                any(), any(), isNull(), any()
        );
    }

    @Test
    void updateStatus_reassignedCourier_notifiesPreviousCourierAndPropagatesPreviousDeliveryManId() {
        User owner = new User();
        owner.setId(USER_ID);
        owner.setName("Buyer");

        UUID oldCourierId = UUID.randomUUID();
        User oldCourier = new User();
        oldCourier.setId(oldCourierId);
        oldCourier.setName("Old Courier");

        UUID newCourierId = UUID.randomUUID();
        com.example.ecom.user.user.model.Role courierRole = new com.example.ecom.user.user.model.Role();
        courierRole.setPermissions(java.util.Set.of(com.example.ecom.common.enums.Permission.DELIVERY_MAN_ACCESS));
        User newCourier = new User();
        newCourier.setId(newCourierId);
        newCourier.setName("New Courier");
        newCourier.setStatus(com.example.ecom.common.enums.UserStatus.ACTIVE);
        newCourier.setRoles(java.util.Set.of(courierRole));

        Order order = new Order();
        order.setId(ORDER_ID);
        order.setUser(owner);
        order.setDeliveryMan(oldCourier);
        order.setStatus(com.example.ecom.order.enums.OrderStatus.ACCEPTED);

        UUID adminId = UUID.randomUUID();
        User admin = new User();
        admin.setId(adminId);
        CustomUserDetails adminDetails = new CustomUserDetails(
                adminId,
                "admin@example.com",
                true,
                List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority(
                        com.example.ecom.common.enums.Permission.ADMIN_ACCESS.getValue()))
        );

        when(orderRepository.findById(ORDER_ID)).thenReturn(Optional.of(order));
        when(userService.findByIdHelper(newCourierId)).thenReturn(newCourier);
        when(userService.findByIdHelper(adminId)).thenReturn(admin);
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        orderService.updateStatus(
                ORDER_ID,
                new com.example.ecom.order.dto.UpdateOrderStatusRequest(
                        com.example.ecom.order.enums.OrderStatus.SHIPPED,
                        "Reassign and dispatch",
                        newCourierId
                ),
                adminDetails
        );

        verify(notificationService).sendToUser(
                eq(newCourierId),
                contains("assigned to deliver Order #" + ORDER_ID),
                eq(com.example.ecom.common.enums.NotificationType.INFO),
                eq("/orders/" + ORDER_ID)
        );
        verify(notificationService).sendToUser(
                eq(oldCourierId),
                eq("Order #" + ORDER_ID + " has been reassigned to another courier."),
                eq(com.example.ecom.common.enums.NotificationType.WARNING),
                eq("/orders")
        );
        verify(orderDeliveryChatClient).syncOrderDeliveryChat(order, oldCourierId, adminId);
        verify(orderTrackingService).notifyOrderStatusUpdated(order, oldCourierId);
    }

    @Test
    void notifyAndRejectPendingOrders_unassignedOrder_skipsDeliveryChatSync() {
        User owner = new User();
        owner.setId(USER_ID);
        owner.setName("Buyer");

        Order pendingOrder = new Order();
        pendingOrder.setId(ORDER_ID);
        pendingOrder.setUser(owner);
        pendingOrder.setStatus(com.example.ecom.order.enums.OrderStatus.PENDING);

        when(orderRepository.findAllByStatusAndCreatedAtBefore(
                eq(com.example.ecom.order.enums.OrderStatus.PENDING), any(Instant.class)))
                .thenReturn(List.of())
                .thenReturn(List.of(pendingOrder));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        orderService.notifyAndRejectPendingOrders();

        verifyNoInteractions(orderDeliveryChatClient);
        verify(orderTrackingService).notifyOrderStatusUpdated(pendingOrder);
    }
}
