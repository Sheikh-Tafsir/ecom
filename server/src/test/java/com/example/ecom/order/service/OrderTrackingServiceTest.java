package com.example.ecom.order.service;

import com.example.ecom.common.dto.CustomUserDetails;
import com.example.ecom.common.enums.Permission;
import com.example.ecom.common.enums.UserStatus;
import com.example.ecom.common.service.MessageService;
import com.example.ecom.order.dto.OrderLocationRequest;
import com.example.ecom.order.dto.OrderLocationResponse;
import com.example.ecom.order.dto.OrderTrackingEvent;
import com.example.ecom.order.enums.OrderStatus;
import com.example.ecom.order.model.Order;
import com.example.ecom.order.repository.OrderRepository;
import com.example.ecom.user.user.model.Role;
import com.example.ecom.user.user.model.User;
import com.example.ecom.user.user.repository.UserRepository;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.cfg.DateTimeFeature;
import tools.jackson.databind.json.JsonMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static com.example.ecom.common.utils.CacheConstants.ORDER_LOCATION_KEY_PREFIX;
import static com.example.ecom.common.utils.CacheConstants.ORDER_TRACKING_CHANNEL;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OrderTrackingServiceTest {

    @Mock
    private OrderRepository orderRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private MessageService messageService;

    @Mock
    private StringRedisTemplate stringRedisTemplate;

    @Mock
    private ValueOperations<String, String> valueOperations;

    private ObjectMapper objectMapper;
    private OrderTrackingService trackingService;

    private static final UUID ORDER_ID = UUID.fromString("a0000000-0000-0000-0000-000000000001");
    private static final UUID OWNER_ID = UUID.fromString("10000000-0000-0000-0000-000000000001");
    private static final UUID COURIER_ID = UUID.fromString("10000000-0000-0000-0000-000000000004");
    private static final UUID STRANGER_ID = UUID.fromString("10000000-0000-0000-0000-000000000099");

    @BeforeEach
    void setUp() {
        objectMapper = JsonMapper.builder()
                .disable(DateTimeFeature.WRITE_DATES_AS_TIMESTAMPS)
                .build();
        trackingService = new OrderTrackingService(
                orderRepository,
                userRepository,
                messageService,
                objectMapper,
                stringRedisTemplate
        );
    }

    private Order buildOrder(OrderStatus status) {
        User owner = new User();
        owner.setId(OWNER_ID);
        owner.setName("Alice");

        Order order = new Order();
        order.setId(ORDER_ID);
        order.setUser(owner);
        order.setStatus(status);
        return order;
    }

    @Test
    void updateCourierLocation_whenShipped_storesRedisAndPublishes() {
        Order order = buildOrder(OrderStatus.SHIPPED);
        User courier = new User();
        courier.setId(COURIER_ID);
        courier.setName("David Courier");
        order.setDeliveryMan(courier);

        CustomUserDetails courierDetails = new CustomUserDetails(
                COURIER_ID,
                "delivery@example.com",
                true,
                List.of(new SimpleGrantedAuthority(Permission.DELIVERY_MAN_ACCESS.getValue()))
        );

        when(orderRepository.findDetailsById(ORDER_ID)).thenReturn(Optional.of(order));
        when(userRepository.findById(COURIER_ID)).thenReturn(Optional.of(courier));
        when(stringRedisTemplate.opsForValue()).thenReturn(valueOperations);

        OrderLocationResponse result = trackingService.updateCourierLocation(
                ORDER_ID,
                new OrderLocationRequest(23.7501, 90.3802, 120.0),
                courierDetails
        );

        assertNotNull(result);
        assertEquals(ORDER_ID, result.orderId());
        assertEquals(23.7501, result.lat());
        assertEquals(90.3802, result.lng());
        assertEquals("David Courier", result.deliveryManName());

        verify(valueOperations).set(
                eq(ORDER_LOCATION_KEY_PREFIX + ORDER_ID),
                anyString(),
                eq(OrderTrackingService.ORDER_LOCATION_TTL)
        );
        verify(stringRedisTemplate).convertAndSend(eq(ORDER_TRACKING_CHANNEL), anyString());
    }

    @Test
    void updateCourierLocation_whenNotShipped_throwsIllegalArgumentException() {
        Order order = buildOrder(OrderStatus.PENDING);
        CustomUserDetails courierDetails = new CustomUserDetails(
                COURIER_ID,
                "delivery@example.com",
                true,
                List.of(new SimpleGrantedAuthority(Permission.DELIVERY_MAN_ACCESS.getValue()))
        );

        when(orderRepository.findDetailsById(ORDER_ID)).thenReturn(Optional.of(order));

        assertThrows(
                IllegalArgumentException.class,
                () -> trackingService.updateCourierLocation(
                        ORDER_ID,
                        new OrderLocationRequest(23.75, 90.38, null),
                        courierDetails
                )
        );
        verifyNoInteractions(stringRedisTemplate);
    }

    @Test
    void getCurrentLocation_deniesUnauthorizedUser() {
        Order order = buildOrder(OrderStatus.SHIPPED);
        CustomUserDetails stranger = new CustomUserDetails(STRANGER_ID, "stranger@example.com", true, List.of());

        when(orderRepository.findDetailsById(ORDER_ID)).thenReturn(Optional.of(order));

        assertThrows(AccessDeniedException.class, () -> trackingService.getCurrentLocation(ORDER_ID, stranger));
    }

    @Test
    void getCurrentLocation_returnsCachedLocationForOwnerWhenShipped() throws Exception {
        Order order = buildOrder(OrderStatus.SHIPPED);
        CustomUserDetails owner = new CustomUserDetails(OWNER_ID, "alice@example.com", true, List.of());
        OrderLocationResponse cached = new OrderLocationResponse(
                ORDER_ID, 23.76, 90.39, 90.0, COURIER_ID, "David Courier", Instant.parse("2026-12-05T03:00:00Z")
        );

        when(orderRepository.findDetailsById(ORDER_ID)).thenReturn(Optional.of(order));
        when(stringRedisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.get(ORDER_LOCATION_KEY_PREFIX + ORDER_ID))
                .thenReturn(objectMapper.writeValueAsString(cached));

        OrderLocationResponse response = trackingService.getCurrentLocation(ORDER_ID, owner);

        assertNotNull(response);
        assertEquals(23.76, response.lat());
        assertEquals(90.39, response.lng());
    }

    @Test
    void notifyOrderStatusUpdated_deletesLocationKeyWhenDeliveredAndPublishes() {
        Order order = buildOrder(OrderStatus.DELIVERED);

        trackingService.notifyOrderStatusUpdated(order);

        verify(stringRedisTemplate).delete(ORDER_LOCATION_KEY_PREFIX + ORDER_ID);
        verify(stringRedisTemplate).convertAndSend(eq(ORDER_TRACKING_CHANNEL), anyString());
    }

    @Test
    void hasTrackingAccess_checksDeliveryVisibilityAndOwner() {
        Order shippedOrder = buildOrder(OrderStatus.SHIPPED);
        Order pendingOrder = buildOrder(OrderStatus.PENDING);

        User courier = new User();
        courier.setId(COURIER_ID);
        courier.setStatus(UserStatus.ACTIVE);
        Role deliveryRole = new Role();
        deliveryRole.setPermissions(Set.of(Permission.DELIVERY_MAN_ACCESS));
        courier.setRoles(Set.of(deliveryRole));

        User owner = new User();
        owner.setId(OWNER_ID);
        owner.setStatus(UserStatus.ACTIVE);
        owner.setRoles(Set.of());

        when(orderRepository.findDetailsById(ORDER_ID)).thenReturn(Optional.of(shippedOrder));
        when(userRepository.findById(COURIER_ID)).thenReturn(Optional.of(courier));
        assertTrue(trackingService.hasTrackingAccess(ORDER_ID, COURIER_ID));

        when(orderRepository.findDetailsById(ORDER_ID)).thenReturn(Optional.of(pendingOrder));
        assertFalse(trackingService.hasTrackingAccess(ORDER_ID, COURIER_ID));

        when(userRepository.findById(OWNER_ID)).thenReturn(Optional.of(owner));
        assertTrue(trackingService.hasTrackingAccess(ORDER_ID, OWNER_ID));
    }

    @Test
    void hasTrackingAccess_whenCourierAssigned_allowsOnlyAssignedCourier() {
        Order shippedOrder = buildOrder(OrderStatus.SHIPPED);
        User assignedCourier = new User();
        assignedCourier.setId(COURIER_ID);
        assignedCourier.setStatus(UserStatus.ACTIVE);
        Role deliveryRole = new Role();
        deliveryRole.setPermissions(Set.of(Permission.DELIVERY_MAN_ACCESS));
        assignedCourier.setRoles(Set.of(deliveryRole));
        shippedOrder.setDeliveryMan(assignedCourier);

        UUID otherCourierId = UUID.randomUUID();
        User otherCourier = new User();
        otherCourier.setId(otherCourierId);
        otherCourier.setStatus(UserStatus.ACTIVE);
        otherCourier.setRoles(Set.of(deliveryRole));

        when(orderRepository.findDetailsById(ORDER_ID)).thenReturn(Optional.of(shippedOrder));
        when(userRepository.findById(COURIER_ID)).thenReturn(Optional.of(assignedCourier));
        when(userRepository.findById(otherCourierId)).thenReturn(Optional.of(otherCourier));

        assertTrue(trackingService.hasTrackingAccess(ORDER_ID, COURIER_ID));
        assertFalse(trackingService.hasTrackingAccess(ORDER_ID, otherCourierId));
    }

    @Test
    void hasTrackingAccess_whenAccepted_allowsOnlyAssignedCourierAndDeniesUnassignedOrOther() {
        Order acceptedOrder = buildOrder(OrderStatus.ACCEPTED);

        Role deliveryRole = new Role();
        deliveryRole.setPermissions(Set.of(Permission.DELIVERY_MAN_ACCESS));

        User assignedCourier = new User();
        assignedCourier.setId(COURIER_ID);
        assignedCourier.setStatus(UserStatus.ACTIVE);
        assignedCourier.setRoles(Set.of(deliveryRole));

        UUID otherCourierId = UUID.randomUUID();
        User otherCourier = new User();
        otherCourier.setId(otherCourierId);
        otherCourier.setStatus(UserStatus.ACTIVE);
        otherCourier.setRoles(Set.of(deliveryRole));

        when(orderRepository.findDetailsById(ORDER_ID)).thenReturn(Optional.of(acceptedOrder));
        when(userRepository.findById(COURIER_ID)).thenReturn(Optional.of(assignedCourier));
        when(userRepository.findById(otherCourierId)).thenReturn(Optional.of(otherCourier));

        // Unassigned ACCEPTED order must be denied for couriers
        assertFalse(trackingService.hasTrackingAccess(ORDER_ID, COURIER_ID));
        assertFalse(trackingService.hasTrackingAccess(ORDER_ID, otherCourierId));

        // Assigned ACCEPTED order is allowed ONLY for the assigned courier
        acceptedOrder.setDeliveryMan(assignedCourier);
        assertTrue(trackingService.hasTrackingAccess(ORDER_ID, COURIER_ID));
        assertFalse(trackingService.hasTrackingAccess(ORDER_ID, otherCourierId));
    }

    @Test
    void notifyOrderStatusUpdated_withPreviousDeliveryManId_publishesBothCourierIds() throws Exception {
        Order order = buildOrder(OrderStatus.SHIPPED);
        UUID previousCourierId = UUID.randomUUID();
        User newCourier = new User();
        newCourier.setId(COURIER_ID);
        order.setDeliveryMan(newCourier);

        trackingService.notifyOrderStatusUpdated(order, previousCourierId);

        ArgumentCaptor<String> payloadCaptor = ArgumentCaptor.forClass(String.class);
        verify(stringRedisTemplate).convertAndSend(eq(ORDER_TRACKING_CHANNEL), payloadCaptor.capture());

        OrderTrackingEvent event = objectMapper.readValue(payloadCaptor.getValue(), OrderTrackingEvent.class);
        assertEquals("STATUS_UPDATED", event.eventType());
        assertEquals(ORDER_ID, event.orderId());
        assertEquals(OWNER_ID, event.customerId());
        assertEquals(COURIER_ID, event.deliveryManId());
        assertEquals(previousCourierId, event.previousDeliveryManId());
        assertEquals(OrderStatus.SHIPPED, event.status());
    }
}
