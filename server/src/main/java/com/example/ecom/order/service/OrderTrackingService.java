package com.example.ecom.order.service;

import com.example.ecom.common.dto.CustomUserDetails;
import com.example.ecom.common.service.MessageService;
import com.example.ecom.order.dto.OrderLocationRequest;
import com.example.ecom.order.dto.OrderLocationResponse;
import com.example.ecom.order.dto.OrderTrackingEvent;
import com.example.ecom.order.enums.OrderStatus;
import com.example.ecom.order.model.Order;
import com.example.ecom.order.repository.OrderRepository;
import com.example.ecom.user.user.model.User;
import com.example.ecom.user.user.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityNotFoundException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.lang.Nullable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static com.example.ecom.common.enums.Permission.ADMIN_ACCESS;
import static com.example.ecom.common.enums.Permission.DELIVERY_MAN_ACCESS;
import static com.example.ecom.common.enums.Permission.SUPER_ADMIN_ACCESS;
import static com.example.ecom.common.utils.CacheConstants.ORDER_LOCATION_KEY_PREFIX;
import static com.example.ecom.common.utils.CacheConstants.ORDER_TRACKING_CHANNEL;
import static com.example.ecom.common.utils.SecurityUtil.hasPermission;

@Slf4j
@Service
public class OrderTrackingService {

    static final Duration ORDER_LOCATION_TTL = Duration.ofHours(6);

    private final OrderRepository orderRepository;
    private final UserRepository userRepository;
    private final MessageService messageService;
    private final ObjectMapper objectMapper;
    @Nullable
    private final StringRedisTemplate stringRedisTemplate;

    public OrderTrackingService(
            OrderRepository orderRepository,
            UserRepository userRepository,
            MessageService messageService,
            ObjectMapper objectMapper
    ) {
        this(orderRepository, userRepository, messageService, objectMapper, null);
    }

    @Autowired
    public OrderTrackingService(
            OrderRepository orderRepository,
            UserRepository userRepository,
            MessageService messageService,
            ObjectMapper objectMapper,
            @Nullable StringRedisTemplate stringRedisTemplate
    ) {
        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
        this.messageService = messageService;
        this.objectMapper = objectMapper;
        this.stringRedisTemplate = stringRedisTemplate;
    }

    public static boolean canUserAccessOrder(
            Order order,
            UUID userId,
            boolean isAdmin,
            boolean isDelivery
    ) {
        if (order == null || userId == null) {
            return false;
        }
        if (isAdmin) {
            return true;
        }
        boolean isOwner = order.getUser() != null && order.getUser().getId().equals(userId);
        if (isOwner) {
            return true;
        }
        if (isDelivery) {
            return (order.getDeliveryMan() != null
                    && order.getDeliveryMan().getId() != null
                    && order.getDeliveryMan().getId().equals(userId)
                    && (isDeliveryVisibleStatus(order.getStatus()) || order.getStatus() == OrderStatus.ACCEPTED))
                    || (order.getDeliveryMan() == null && isDeliveryVisibleStatus(order.getStatus()));
        }
        return false;
    }

    public static boolean canUserAccessOrder(Order order, CustomUserDetails userDetails) {
        if (order == null || userDetails == null) {
            return false;
        }
        boolean isAdmin = hasPermission(List.of(ADMIN_ACCESS.getValue(), SUPER_ADMIN_ACCESS.getValue()), userDetails);
        boolean isDelivery = hasPermission(List.of(DELIVERY_MAN_ACCESS.getValue()), userDetails);
        return canUserAccessOrder(order, userDetails.getId(), isAdmin, isDelivery);
    }

    public static boolean isDeliveryVisibleStatus(OrderStatus status) {
        return status == OrderStatus.SHIPPED
                || status == OrderStatus.DELIVERED
                || status == OrderStatus.RETURNED;
    }

    @Transactional(readOnly = true)
    public boolean hasTrackingAccess(UUID orderId, UUID userId) {
        if (orderId == null || userId == null) {
            return false;
        }
        Order order = orderRepository.findDetailsById(orderId).orElse(null);
        User user = userRepository.findById(userId).orElse(null);
        if (order == null || user == null || !user.isEnabled()) {
            return false;
        }
        Set<String> perms = user.getPermissionValues();
        boolean isAdmin = perms.contains(ADMIN_ACCESS.getValue()) || perms.contains(SUPER_ADMIN_ACCESS.getValue());
        boolean isDelivery = perms.contains(DELIVERY_MAN_ACCESS.getValue());
        return canUserAccessOrder(order, userId, isAdmin, isDelivery);
    }

    @Transactional(readOnly = true)
    public OrderLocationResponse getCurrentLocation(UUID orderId, CustomUserDetails userDetails) {
        Order order = orderRepository.findDetailsById(orderId)
                .orElseThrow(() -> new EntityNotFoundException(messageService.get("error.entity.not.found", "Order", orderId)));

        if (!canUserAccessOrder(order, userDetails)) {
            throw new AccessDeniedException("Access denied");
        }

        if (order.getStatus() != OrderStatus.SHIPPED || stringRedisTemplate == null) {
            return null;
        }

        try {
            String raw = stringRedisTemplate.opsForValue().get(ORDER_LOCATION_KEY_PREFIX + orderId);
            if (raw == null || raw.isBlank()) {
                return null;
            }
            return objectMapper.readValue(raw, OrderLocationResponse.class);
        } catch (Exception e) {
            log.warn("Failed to read cached delivery location for order {}: {}", orderId, e.getMessage());
            return null;
        }
    }

    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).DELIVERY_MAN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @Transactional(readOnly = true)
    public OrderLocationResponse updateCourierLocation(
            UUID orderId,
            OrderLocationRequest request,
            CustomUserDetails userDetails
    ) {
        Order order = orderRepository.findDetailsById(orderId)
                .orElseThrow(() -> new EntityNotFoundException(messageService.get("error.entity.not.found", "Order", orderId)));

        if (order.getStatus() != OrderStatus.SHIPPED) {
            throw new IllegalArgumentException("Live courier tracking is only active when order status is Shipped");
        }

        boolean isAdmin = hasPermission(List.of(ADMIN_ACCESS.getValue(), SUPER_ADMIN_ACCESS.getValue()), userDetails);
        if (!isAdmin && order.getDeliveryMan() != null && !order.getDeliveryMan().getId().equals(userDetails.getId())) {
            throw new AccessDeniedException("Order is assigned to another delivery partner");
        }

        String courierName = userRepository.findById(userDetails.getId())
                .map(User::getName)
                .filter(name -> !name.isBlank())
                .orElse("Delivery Partner");

        OrderLocationResponse response = new OrderLocationResponse(
                orderId,
                request.lat(),
                request.lng(),
                request.heading(),
                userDetails.getId(),
                courierName,
                Instant.now()
        );

        saveLocationAndPublish(order, response);
        return response;
    }

    public void notifyOrderStatusUpdated(Order order) {
        notifyOrderStatusUpdated(order, null);
    }

    public void notifyOrderStatusUpdated(Order order, @Nullable UUID previousDeliveryManId) {
        if (order == null || order.getId() == null) {
            return;
        }
        if (stringRedisTemplate == null) {
            return;
        }

        UUID orderId = order.getId();
        UUID customerId = order.getUser() != null ? order.getUser().getId() : null;
        UUID deliveryManId = order.getDeliveryMan() != null ? order.getDeliveryMan().getId() : null;
        OrderStatus status = order.getStatus();

        Runnable publish = () -> {
            try {
                if (status != OrderStatus.SHIPPED) {
                    stringRedisTemplate.delete(ORDER_LOCATION_KEY_PREFIX + orderId);
                }
                OrderTrackingEvent event = OrderTrackingEvent.statusUpdated(
                        orderId,
                        customerId,
                        deliveryManId,
                        previousDeliveryManId,
                        status
                );
                stringRedisTemplate.convertAndSend(ORDER_TRACKING_CHANNEL, objectMapper.writeValueAsString(event));
            } catch (Exception e) {
                log.warn("Failed to publish order status tracking event for {}: {}", orderId, e.getMessage());
            }
        };

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    publish.run();
                }
            });
        } else {
            publish.run();
        }
    }

    private void saveLocationAndPublish(Order order, OrderLocationResponse location) {
        if (stringRedisTemplate == null) {
            return;
        }
        try {
            String locationJson = objectMapper.writeValueAsString(location);
            stringRedisTemplate.opsForValue().set(
                    ORDER_LOCATION_KEY_PREFIX + order.getId(),
                    locationJson,
                    ORDER_LOCATION_TTL
            );
            UUID customerId = order.getUser() != null ? order.getUser().getId() : null;
            OrderTrackingEvent event = OrderTrackingEvent.locationUpdated(
                    order.getId(),
                    customerId,
                    order.getStatus(),
                    location
            );
            stringRedisTemplate.convertAndSend(ORDER_TRACKING_CHANNEL, objectMapper.writeValueAsString(event));
        } catch (Exception e) {
            log.warn("Failed to cache/publish courier location for order {}: {}", order.getId(), e.getMessage());
        }
    }
}
