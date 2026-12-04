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
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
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
@RequiredArgsConstructor
public class OrderService {

    private final ProductService productService;

    private final MessageService messageService;

    private final OrderRepository orderRepository;

    private final StockService stockService;

    private final UserService userService;

    private final NotificationService notificationService;

    private final MailEventPublisher mailEventPublisher;

    private final OrderStatusHistoryRepository orderStatusHistoryRepository;

    public Page<OrderListResponse> findAll(LocalDate fromDate, LocalDate toDate, OrderStatus status, String productName,
                                           CustomUserDetails userDetails, Pageable pageable) {

        DateRangeDto dateRange = resolveDates(fromDate, toDate);

        List<OrderStatus> statuses = status == null ? null : List.of(status);

        if (hasPermission(List.of(SUPER_ADMIN_ACCESS.getValue(), ADMIN_ACCESS.getValue()), userDetails)) {
            return orderRepository.findAllByStatus(null, statuses, dateRange.fromDate(), dateRange.toDate(), productName,
                    getValidPageable(pageable)).map(OrderListResponse::new);
        }

        if (hasPermission(List.of(DELIVERY_MAN_ACCESS.getValue()), userDetails)) {
            if (statuses == null) {
                return orderRepository.findAllByStatus(null,
                        List.of(OrderStatus.SHIPPED, OrderStatus.DELIVERED, OrderStatus.RETURNED),
                        dateRange.fromDate(), dateRange.toDate(), productName, getValidPageable(pageable)).map(OrderListResponse::new);
            }

            if (status != OrderStatus.SHIPPED && status != OrderStatus.DELIVERED && status != OrderStatus.RETURNED) {
                statuses = List.of(OrderStatus.SHIPPED);
            }

            return orderRepository.findAllByStatus(null, statuses, dateRange.fromDate(), dateRange.toDate(), productName,
                    getValidPageable(pageable)).map(OrderListResponse::new);
        }

        return orderRepository.findAllByStatus(userDetails.getId(), statuses, dateRange.fromDate(), dateRange.toDate(),
                productName, getValidPageable(pageable)).map(OrderListResponse::new);
    }

    public OrderResponse findById(UUID id, CustomUserDetails userDetails) {
        Order order = orderRepository.findDetailsById(id)
                .orElseThrow(() -> new EntityNotFoundException(messageService.get("error.entity.not.found", "Order", id)));

        boolean isOwner = userDetails != null && order.getUser() != null && order.getUser().getId().equals(userDetails.getId());
        boolean isAdmin = userDetails != null && hasPermission(
                List.of(ADMIN_ACCESS.getValue(), SUPER_ADMIN_ACCESS.getValue()), userDetails);
        boolean isDeliveryVisible = userDetails != null
                && hasPermission(List.of(DELIVERY_MAN_ACCESS.getValue()), userDetails)
                && (order.getStatus() == OrderStatus.SHIPPED
                    || order.getStatus() == OrderStatus.DELIVERED
                    || order.getStatus() == OrderStatus.RETURNED);

        if (!isOwner && !isAdmin && !isDeliveryVisible) {
            throw new AccessDeniedException("Access denied");
        }

        return new OrderResponse(order);
    }

    @Transactional
    public CreateOrderResponse create(CreateOrderRequest request, String idempotencyKey, CustomUserDetails userDetails) {
        Order order = new Order();
        order.setName(request.name());
        order.setPhone(request.phone());
        order.setAddress(request.address());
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

        notificationService.sendToAdmins(
                "New order #" + savedOrder.getId() + " placed (" + savedOrder.getPaymentMethod().getValue() + ")",
                NotificationType.INFO
        );
        sendOrderEmail(
                user,
                "Order Confirmation #" + savedOrder.getId(),
                "Thank you for your order!\n\nOrder ID: " + savedOrder.getId()
                        + "\nTotal: " + savedOrder.getTotalPrice() + " BDT"
                        + "\nPayment Method: " + savedOrder.getPaymentMethod().getValue()
                        + "\nStatus: " + savedOrder.getStatus().getValue()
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
        notificationService.sendToAdmins(
                "Order #" + savedOrder.getId() + " was cancelled by the customer.",
                NotificationType.WARNING
        );
        sendOrderEmail(
                savedOrder.getUser(),
                "Order Cancelled #" + savedOrder.getId(),
                "Your order #" + savedOrder.getId() + " has been cancelled as requested."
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
        log.info("Update order: {} from {} to {} by user: {}", id, oldStatus, status, userDetails.getId());

        if (order.isCancelledOrRejected() && !status.isCancellationOrRejection()) {
            throw new IllegalArgumentException("Cancelled/Rejected order cannot be reopened");
        }

        if (!order.getStatus().canTransitionTo(status)) {
            throw new IllegalArgumentException("Invalid order status transition");
        }

        boolean isAdmin = hasPermission(List.of(ADMIN_ACCESS.getValue(), SUPER_ADMIN_ACCESS.getValue()), userDetails);
        if (!isAdmin && hasPermission(List.of(DELIVERY_MAN_ACCESS.getValue()), userDetails)) {
            if (status != OrderStatus.DELIVERED && status != OrderStatus.RETURNED) {
                throw new AccessDeniedException("Delivery man " + userDetails + " can't access order: " + id);
            }
        }

        if (status == OrderStatus.DELIVERED) {
            order.setPaid(true);
        }

        if (status == OrderStatus.ACCEPTED && order.getStatus() != OrderStatus.ACCEPTED) {
            consumeStockForAcceptedOrder(order);
        } else if ((status == OrderStatus.CANCELLED || status == OrderStatus.REJECTED || status == OrderStatus.RETURNED)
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
        }
    }

    public void notifyAndRejectPendingOrders() {
        Instant oneDayAgo = Instant.now().minus(1, ChronoUnit.DAYS);
        Instant twoDaysAgo = Instant.now().minus(2, ChronoUnit.DAYS);

        // 1. Notify admins about orders > 1 days old
        List<Order> ordersToNotify = orderRepository.findAllByStatusAndCreatedAtBefore(OrderStatus.PENDING, oneDayAgo);
        if (!ordersToNotify.isEmpty()) {
            String message = "There are " + ordersToNotify.size() + " orders pending for more than 1 day.";
            notificationService.sendToAdmins(message, NotificationType.WARNING);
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
        });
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
        String message = "Order #" + order.getId() + " is now " + status.getValue() + ".";
        notificationService.sendToUser(order.getUser().getId(), message, notificationType);
        sendOrderEmail(
                order.getUser(),
                "Order Update #" + order.getId() + " — " + status.getValue(),
                message + (detail != null && !detail.isBlank() ? "\n\nDetails: " + detail : "")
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
