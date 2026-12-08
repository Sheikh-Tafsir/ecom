package com.example.ecom.order.service;

import com.example.ecom.common.dto.CustomUserDetails;
import com.example.ecom.common.dto.DateRangeDto;
import com.example.ecom.common.dto.MailMessageDto;
import com.example.ecom.common.enums.NotificationType;
import com.example.ecom.common.service.mail.MailEventPublisher;
import com.example.ecom.order.enums.OrderStatus;
import com.example.ecom.order.model.Order;
import com.example.ecom.order.model.OrderItem;
import com.example.ecom.order.model.OrderStatusHistory;
import com.example.ecom.product.product.model.Product;
import com.example.ecom.user.user.model.User;
import com.example.ecom.common.service.MessageService;
import com.example.ecom.order.dto.*;
import com.example.ecom.order.repository.OrderRepository;
import com.example.ecom.order.dto.CreateOrderResponse;
import com.example.ecom.order.repository.OrderStatusHistoryRepository;
import com.example.ecom.product.product.service.ProductService;
import com.example.ecom.product.stock.service.StockService;
import com.example.ecom.user.user.service.UserService;
import jakarta.persistence.EntityNotFoundException;
import jakarta.validation.ValidationException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.lang.Nullable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

import static com.example.ecom.common.enums.Permission.*;
import static com.example.ecom.common.utils.DateUtils.resolveDates;
import static com.example.ecom.common.utils.SecurityUtil.*;
import static com.example.ecom.common.utils.Utils.getValidPageable;
import static com.example.ecom.common.utils.Utils.isNull;

import com.example.ecom.common.service.notification.NotificationService;

@Slf4j
@Service
public class OrderService {

    private final ProductService productService;

    private final MessageService messageService;

    private final OrderRepository orderRepository;

    private final StockService stockService;

    private final UserService userService;

    private final NotificationService notificationService;

    private final MailEventPublisher mailEventPublisher;

    private final OrderStatusHistoryRepository orderStatusHistoryRepository;

    private final OrderTrackingService orderTrackingService;

    @Nullable
    private final OrderDeliveryChatClient orderDeliveryChatClient;

    @Autowired
    public OrderService(
            ProductService productService,
            MessageService messageService,
            OrderRepository orderRepository,
            StockService stockService,
            UserService userService,
            NotificationService notificationService,
            MailEventPublisher mailEventPublisher,
            OrderStatusHistoryRepository orderStatusHistoryRepository,
            OrderTrackingService orderTrackingService,
            @Nullable OrderDeliveryChatClient orderDeliveryChatClient
    ) {
        this.productService = productService;
        this.messageService = messageService;
        this.orderRepository = orderRepository;
        this.stockService = stockService;
        this.userService = userService;
        this.notificationService = notificationService;
        this.mailEventPublisher = mailEventPublisher;
        this.orderStatusHistoryRepository = orderStatusHistoryRepository;
        this.orderTrackingService = orderTrackingService;
        this.orderDeliveryChatClient = orderDeliveryChatClient;
    }

    @Transactional(readOnly = true)
    public Page<OrderListResponse> findAll(LocalDate fromDate, LocalDate toDate, OrderStatus status, String productName,
                                           CustomUserDetails userDetails, Pageable pageable) {

        DateRangeDto dateRange = resolveDates(fromDate, toDate);

        List<OrderStatus> statuses = status == null ? null : List.of(status);

        if (hasPermission(List.of(SUPER_ADMIN_ACCESS.getValue(), ADMIN_ACCESS.getValue()), userDetails)) {
            return orderRepository.findAllByStatus(null, null, statuses, dateRange.fromDate(), dateRange.toDate(), productName,
                    getValidPageable(pageable)).map(OrderListResponse::new);
        }

        if (hasPermission(List.of(DELIVERY_MAN_ACCESS.getValue()), userDetails)) {
            if (statuses == null) {
                return orderRepository.findAllByStatus(null, userDetails.getId(),
                        List.of(OrderStatus.ACCEPTED, OrderStatus.SHIPPED, OrderStatus.DELIVERED, OrderStatus.RETURNED),
                        dateRange.fromDate(), dateRange.toDate(), productName, getValidPageable(pageable)).map(OrderListResponse::new);
            }

            if (status != OrderStatus.ACCEPTED
                    && status != OrderStatus.SHIPPED
                    && status != OrderStatus.DELIVERED
                    && status != OrderStatus.RETURNED) {
                statuses = List.of(OrderStatus.SHIPPED);
            }

            return orderRepository.findAllByStatus(null, userDetails.getId(), statuses, dateRange.fromDate(), dateRange.toDate(), productName,
                    getValidPageable(pageable)).map(OrderListResponse::new);
        }

        return orderRepository.findAllByStatus(userDetails.getId(), null, statuses, dateRange.fromDate(), dateRange.toDate(),
                productName, getValidPageable(pageable)).map(OrderListResponse::new);
    }

    @Transactional(readOnly = true)
    public OrderResponse findById(UUID id, CustomUserDetails userDetails) {
        Order order = orderRepository.findDetailsById(id)
                .orElseThrow(() -> new EntityNotFoundException(messageService.get("error.entity.not.found", "Order", id)));

        if (!OrderTrackingService.canUserAccessOrder(order, userDetails)) {
            throw new AccessDeniedException("Access denied");
        }

        return new OrderResponse(order);
    }

    @Transactional(readOnly = true)
    public OrderDeliveryParticipantsResponse getDeliveryParticipants(UUID orderId) {
        Order order = orderRepository.findDetailsById(orderId)
                .orElseThrow(() -> new EntityNotFoundException(messageService.get("error.entity.not.found", "Order", orderId)));

        UUID customerId = order.getUser() != null ? order.getUser().getId() : null;
        String customerName = order.getUser() != null ? order.getUser().getName() : order.getName();
        UUID deliveryManId = order.getDeliveryMan() != null ? order.getDeliveryMan().getId() : null;
        String deliveryManName = order.getDeliveryMan() != null ? order.getDeliveryMan().getName() : null;
        boolean closed = order.getStatus() != null && order.getStatus().isDeliveryChatClosedStatus();

        return new OrderDeliveryParticipantsResponse(
                order.getId(),
                customerId,
                customerName,
                deliveryManId,
                deliveryManName,
                order.getStatus(),
                closed
        );
    }

    @Transactional
    public CreateOrderResponse create(CreateOrderRequest request, String idempotencyKey, CustomUserDetails userDetails) {
        Order order = new Order();
        order.setName(request.name());
        order.setPhone(request.phone());
        order.setAddress(request.address());
        order.setDeliveryLat(request.deliveryLat());
        order.setDeliveryLng(request.deliveryLng());
        order.setPaymentMethod(request.paymentMethod());
        order.setIdempotencyKey(idempotencyKey);

        User user = userService.findByIdHelper(userDetails.getId());
        if (isNull(order.getName())) {
            order.setName(user.getName());
        }

        order.setUser(user);
        request.items().forEach(itemRequest -> addProduct(order, itemRequest));

        // Reserve stock at checkout
        order.getItems().forEach(item -> productService.decreaseForOrder(item.getProduct(), item.getQuantity()));

        Order savedOrder = orderRepository.save(order);
        recordStatusChange(savedOrder, null, OrderStatus.PENDING, user, "Order created");

        String orderLink = "/orders/" + savedOrder.getId();
        notificationService.sendToAdmins(
                "New order #" + savedOrder.getId() + " placed (" + savedOrder.getPaymentMethod().getValue() + ")",
                NotificationType.INFO,
                orderLink
        );
        sendOrderEmail(
                user,
                "Order Confirmation #" + savedOrder.getId(),
                "Thank you for your order!\n\nOrder ID: " + savedOrder.getId()
                        + "\nTotal: " + savedOrder.getTotalPrice() + " BDT"
                        + "\nPayment Method: " + savedOrder.getPaymentMethod().getValue()
                        + "\nStatus: " + savedOrder.getStatus().getValue()
                        + "\nTrack Order: " + orderLink
        );

        return new CreateOrderResponse(savedOrder.getId(), savedOrder.getTotalPrice());
    }

    @Transactional
    public OrderResponse cancel(UUID id, CustomUserDetails userDetails) {
        Order order = findByIdHelper(id);

        if (order.getStatus() != OrderStatus.PENDING) {
            throw new IllegalArgumentException("Order is not in pending state");
        }

        if (!isOwner(order.getUser().getId(), userDetails)) {
            throwAccessException(order.getUser().getId(), userDetails.getId(), "Order", order.getId());
        }

        restoreOrderStock(order);

        User actor = userService.findByIdHelper(userDetails.getId());
        recordStatusChange(order, OrderStatus.PENDING, OrderStatus.CANCELLED, actor, "Order cancelled by customer");
        order.setStatus(OrderStatus.CANCELLED);

        Order savedOrder = orderRepository.save(order);
        syncDeliveryChat(savedOrder, null, actor.getId());
        orderTrackingService.notifyOrderStatusUpdated(savedOrder);
        String orderLink = "/orders/" + savedOrder.getId();
        notificationService.sendToAdmins(
                "Order #" + savedOrder.getId() + " was cancelled by the customer.",
                NotificationType.WARNING,
                orderLink
        );
        sendOrderEmail(
                savedOrder.getUser(),
                "Order Cancelled #" + savedOrder.getId(),
                "Your order #" + savedOrder.getId() + " has been cancelled as requested.\nOrder link: " + orderLink
        );

        return new OrderResponse(savedOrder);
    }

    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).DELIVERY_MAN_ACCESS.getValue())")
    @Transactional
    public OrderResponse updateStatus(UUID id, UpdateOrderStatusRequest request, CustomUserDetails userDetails) {
        Order order = findByIdHelper(id);
        OrderStatus status = request.status();
        OrderStatus oldStatus = order.getStatus();
        UUID previousDeliveryManId = order.getDeliveryMan() != null ? order.getDeliveryMan().getId() : null;
        log.info("Update order: {} from {} to {} by user: {}", id, oldStatus, status, userDetails.getId());

        if (order.isCancelledOrRejected() && !status.isCancellationOrRejection()) {
            throw new IllegalArgumentException("Cancelled/Rejected order cannot be reopened");
        }

        if (status == OrderStatus.CANCELLED) {
            throw new ValidationException("Use the customer cancel action on pending orders, or reject the order instead");
        }

        if (!order.getStatus().canTransitionTo(status)) {
            throw new IllegalArgumentException("Invalid order status transition");
        }

        boolean isAdmin = hasPermission(List.of(ADMIN_ACCESS.getValue(), SUPER_ADMIN_ACCESS.getValue()), userDetails);
        if (!isAdmin && hasPermission(List.of(DELIVERY_MAN_ACCESS.getValue()), userDetails)) {
            if (status != OrderStatus.DELIVERED && status != OrderStatus.RETURNED) {
                throw new AccessDeniedException("Delivery man " + userDetails + " can't access order: " + id);
            }
            if (order.getDeliveryMan() == null || !order.getDeliveryMan().getId().equals(userDetails.getId())) {
                throw new AccessDeniedException("Order is not assigned to your delivery account");
            }
        }

        if (isAdmin && request.deliveryManId() != null && (status == OrderStatus.SHIPPED || status == OrderStatus.ACCEPTED)) {
            User courier = validateActiveDeliveryMan(request.deliveryManId());
            order.setDeliveryMan(courier);
        }

        if (status == OrderStatus.SHIPPED && order.getDeliveryMan() == null) {
            throw new ValidationException("Assign a delivery courier before marking order as shipped");
        }

        if (status == OrderStatus.REFUNDED && !order.isPaid()) {
            throw new ValidationException("Unpaid orders cannot be marked as refunded");
        }

        if (status == OrderStatus.DELIVERED) {
            order.setPaid(true);
        }

        if (status == OrderStatus.ACCEPTED && order.getStatus() != OrderStatus.ACCEPTED) {
            consumeStockForAcceptedOrder(order);
        } else if ((status == OrderStatus.CANCELLED || status == OrderStatus.REJECTED || status == OrderStatus.RETURNED
                || (status == OrderStatus.REFUNDED && order.getStatus() == OrderStatus.ACCEPTED))
                && (order.getStatus() == OrderStatus.PENDING || order.getStatus() == OrderStatus.ACCEPTED || order.getStatus() == OrderStatus.SHIPPED)) {
            restoreOrderStock(order);
        }

        User actor = userService.findByIdHelper(userDetails.getId());
        String comment = (request.comment() != null && !request.comment().isBlank())
                ? request.comment().trim()
                : "Status updated to " + status.getValue();
        recordStatusChange(order, oldStatus, status, actor, comment);
        order.setStatus(status);

        Order savedOrder = orderRepository.save(order);
        notifyCustomerOrderStatus(savedOrder, status, comment);
        if (savedOrder.getDeliveryMan() != null
                && !savedOrder.getDeliveryMan().getId().equals(previousDeliveryManId)
                && !savedOrder.getStatus().isDeliveryChatClosedStatus()) {
            String orderLink = "/orders/" + savedOrder.getId();
            notificationService.sendToUser(
                    savedOrder.getDeliveryMan().getId(),
                    "You have been assigned to deliver Order #" + savedOrder.getId() + ".",
                    NotificationType.INFO,
                    orderLink
            );
            if (previousDeliveryManId != null) {
                notificationService.sendToUser(
                        previousDeliveryManId,
                        "Order #" + savedOrder.getId() + " has been reassigned to another courier.",
                        NotificationType.WARNING,
                        "/orders"
                );
            }
        }
        syncDeliveryChat(savedOrder, previousDeliveryManId, actor.getId());
        orderTrackingService.notifyOrderStatusUpdated(savedOrder, previousDeliveryManId);

        return new OrderResponse(savedOrder);
    }

    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @Transactional
    public OrderResponse assignDeliveryMan(UUID id, AssignDeliveryManRequest request, CustomUserDetails userDetails) {
        Order order = findByIdHelper(id);
        if (order.getStatus() != OrderStatus.ACCEPTED && order.getStatus() != OrderStatus.SHIPPED) {
            throw new IllegalArgumentException("Delivery person can only be assigned to Accepted or Shipped orders");
        }

        User newCourier = validateActiveDeliveryMan(request.deliveryManId());
        UUID previousDeliveryManId = order.getDeliveryMan() != null ? order.getDeliveryMan().getId() : null;
        if (newCourier.getId().equals(previousDeliveryManId)) {
            return new OrderResponse(order);
        }

        order.setDeliveryMan(newCourier);
        User actor = userService.findByIdHelper(userDetails.getId());
        String comment = (request.comment() != null && !request.comment().isBlank())
                ? request.comment().trim()
                : (previousDeliveryManId != null
                    ? "Delivery reassigned to " + newCourier.getName()
                    : "Assigned courier: " + newCourier.getName());
        recordStatusChange(order, order.getStatus(), order.getStatus(), actor, comment);

        Order savedOrder = orderRepository.save(order);
        String orderLink = "/orders/" + savedOrder.getId();
        notificationService.sendToUser(
                newCourier.getId(),
                "You have been assigned to deliver Order #" + savedOrder.getId() + ".",
                NotificationType.INFO,
                orderLink
        );
        if (previousDeliveryManId != null) {
            notificationService.sendToUser(
                    previousDeliveryManId,
                    "Order #" + savedOrder.getId() + " has been reassigned to another courier.",
                    NotificationType.WARNING,
                    "/orders"
            );
        }
        syncDeliveryChat(savedOrder, previousDeliveryManId, actor.getId());
        orderTrackingService.notifyOrderStatusUpdated(savedOrder, previousDeliveryManId);

        return new OrderResponse(savedOrder);
    }

    // -- helpers --
    @Transactional
    public void delete(UUID id) {
        Order order = findByIdHelper(id);
        orderRepository.delete(order);
    }

    @Transactional
    public void acceptOrderForPrepayment(UUID id) {
        Order order = findByIdHelper(id);
        if (order.getStatus() != OrderStatus.PENDING && order.getStatus() != OrderStatus.ACCEPTED) {
            throw new ValidationException("Order cannot accept prepayment in status: " + order.getStatus().getValue());
        }
        OrderStatus oldStatus = order.getStatus();
        boolean newlyAccepted = order.getStatus() != OrderStatus.ACCEPTED;
        if (newlyAccepted) {
            consumeStockForAcceptedOrder(order);
            order.setStatus(OrderStatus.ACCEPTED);
            recordStatusChange(order, oldStatus, OrderStatus.ACCEPTED, order.getUser(), "Accepted upon payment confirmation");
        }
        order.setPaid(true);
        Order savedOrder = orderRepository.save(order);

        if (newlyAccepted) {
            notifyCustomerOrderStatus(savedOrder, OrderStatus.ACCEPTED, "Payment received and order accepted.");
            orderTrackingService.notifyOrderStatusUpdated(savedOrder);
        }
    }

    @Transactional
    public void notifyAndRejectPendingOrders() {
        Instant oneDayAgo = Instant.now().minus(1, ChronoUnit.DAYS);
        Instant twoDaysAgo = Instant.now().minus(2, ChronoUnit.DAYS);

        // 1. Notify admins about orders > 1 days old
        List<Order> ordersToNotify = orderRepository.findAllByStatusAndCreatedAtBefore(OrderStatus.PENDING, oneDayAgo);
        if (!ordersToNotify.isEmpty()) {
            String message = "There are " + ordersToNotify.size() + " orders pending for more than 1 day.";
            notificationService.sendToAdmins(message, NotificationType.WARNING, "/orders");
            log.info("Notified connected admins about {} pending orders", ordersToNotify.size());
        }

        // 2. Reject orders > 2 days old
        List<Order> ordersToReject = orderRepository.findAllByStatusAndCreatedAtBefore(OrderStatus.PENDING, twoDaysAgo);
        ordersToReject.forEach(order -> {
            log.info("Rejecting order {} due to inactivity (more than 2 days old)", order.getId());
            restoreOrderStock(order);
            recordStatusChange(order, OrderStatus.PENDING, OrderStatus.REJECTED, null, "Auto-rejected due to inactivity (>2 days)");
            order.setStatus(OrderStatus.REJECTED);
            Order saved = orderRepository.save(order);
            notifyCustomerOrderStatus(saved, OrderStatus.REJECTED, "Auto-rejected after 2 days pending.");
            if (saved.getDeliveryMan() != null) {
                syncDeliveryChat(saved, null, null);
            }
            orderTrackingService.notifyOrderStatusUpdated(saved);
        });
    }

    private User validateActiveDeliveryMan(UUID deliveryManId) {
        User courier = userService.findByIdHelper(deliveryManId);
        if (!courier.isEnabled()) {
            throw new ValidationException("Selected delivery person account is not active");
        }
        if (!courier.getPermissionValues().contains(DELIVERY_MAN_ACCESS.getValue())) {
            throw new ValidationException("Selected user does not have delivery personnel permission");
        }
        return courier;
    }

    private void syncDeliveryChat(Order order, UUID previousDeliveryManId, UUID actorId) {
        if (orderDeliveryChatClient == null || order == null) {
            return;
        }
        UUID currentDeliveryManId = order.getDeliveryMan() != null ? order.getDeliveryMan().getId() : null;
        boolean closed = order.getStatus() != null && order.getStatus().isDeliveryChatClosedStatus();
        if (currentDeliveryManId == null && previousDeliveryManId == null && !closed) {
            return;
        }
        orderDeliveryChatClient.syncOrderDeliveryChat(order, previousDeliveryManId, actorId);
    }

    private void notifyCustomerOrderStatus(Order order, OrderStatus status, String detail) {
        if (order == null || order.getUser() == null || status == null) {
            return;
        }
        NotificationType notificationType = switch (status) {
            case ACCEPTED, DELIVERED, COMPLETED, REFUNDED -> NotificationType.SUCCESS;
            case CANCELLED, REJECTED, RETURNED -> NotificationType.WARNING;
            case LOST -> NotificationType.ERROR;
            case PENDING, SHIPPED -> NotificationType.INFO;
        };
        String orderLink = "/orders/" + order.getId();
        String message = status == OrderStatus.ACCEPTED
                ? "Your order #" + order.getId() + " has been approved! View status & track your order."
                : "Order #" + order.getId() + " is now " + status.getValue() + ".";
        notificationService.sendToUser(order.getUser().getId(), message, notificationType, orderLink);
        sendOrderEmail(
                order.getUser(),
                "Order Update #" + order.getId() + " — " + status.getValue(),
                message + "\nOrder link: " + orderLink
                        + (detail != null && !detail.isBlank() ? "\n\nDetails: " + detail : "")
        );
    }

    private void sendOrderEmail(User user, String subject, String body) {
        if (mailEventPublisher == null || user == null || user.getEmail() == null || user.getEmail().isBlank()) {
            return;
        }
        try {
            mailEventPublisher.send(new MailMessageDto(user.getEmail(), subject, body));
        } catch (Exception e) {
            log.warn("Failed to queue order email for user {}: {}", user.getId(), e.getMessage());
        }
    }

    private void recordStatusChange(Order order, OrderStatus fromStatus, OrderStatus toStatus, User user, String comment) {
        OrderStatusHistory history = new OrderStatusHistory(order, fromStatus, toStatus, user, comment);
        orderStatusHistoryRepository.save(history);
        if (order.getStatusHistories() != null) {
            order.getStatusHistories().add(history);
        }
    }

    private void restoreOrderStock(Order order) {
        order.getItems().forEach(item -> productService.increaseQuantity(item.getProduct(), item.getQuantity()));
    }

    private Order findByIdHelper(UUID id) {
        return orderRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException(messageService.get("error.entity.not.found", "Order", id)));
    }

    private void addProduct(Order order, CreateOrderItemRequest request) {
        Product product = productService.findByIdHelper(request.productId());
        order.addItem(product, request.quantity());
    }

    private void consumeStockForAcceptedOrder(Order order) {
        // Sort by product ID to prevent deadlock from non-deterministic lock order
        order.getItems().stream()
            .sorted(Comparator.comparing(item -> item.getProduct().getId()))
            .forEach(item -> stockService.consume(item.getProduct(), item.getQuantity(), item.getOrder()));
    }
}
