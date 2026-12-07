package com.example.ecom.order.repository;

import com.example.ecom.order.enums.OrderStatus;
import com.example.ecom.order.model.Order;
import com.example.ecom.product.sale.dto.OrderFunnelItem;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface OrderRepository extends JpaRepository<Order, UUID> {

    @EntityGraph(attributePaths = {"user", "deliveryMan", "items", "items.product", "items.product.images", "statusHistories", "statusHistories.changedBy"})
    @Query("select o from Order o where o.id = :id")
    Optional<Order> findDetailsById(UUID id);

    @EntityGraph(attributePaths = {"user", "deliveryMan", "items", "items.product"})
    @Query("""
            SELECT o FROM Order o
            LEFT JOIN o.items i
            LEFT JOIN i.product p
            WHERE (:userId IS NULL OR o.user.id = :userId)
              AND (:deliveryManId IS NULL OR o.deliveryMan.id = :deliveryManId OR (o.deliveryMan IS NULL AND o.status <> com.example.ecom.order.enums.OrderStatus.ACCEPTED))
              AND (:statuses IS NULL OR o.status IN :statuses)
              AND o.createdAt BETWEEN :fromDate AND :toDate
              AND (:productName IS NULL OR LOWER(CAST(p.name AS string)) LIKE LOWER(CONCAT('%', CAST(:productName AS string), '%')))
            ORDER BY o.createdAt ASC
            """)
    Page<Order> findAllByStatus(
            @Param("userId") UUID userId,
            @Param("deliveryManId") UUID deliveryManId,
            @Param("statuses") List<OrderStatus> statuses,
            @Param("fromDate") Instant fromDate,
            @Param("toDate") Instant toDate,
            @Param("productName") String productName,
            Pageable pageable
    );

    List<Order> findAllByStatusAndCreatedAtBefore(OrderStatus status, Instant dateTime);

    @Query("""
            SELECT new com.example.ecom.product.sale.dto.OrderFunnelItem(
                o.status,
                COUNT(o),
                SUM(o.totalPrice)
            )
            FROM Order o
            WHERE o.createdAt BETWEEN :fromDate AND :toDate
            GROUP BY o.status
            """)
    List<OrderFunnelItem> countFunnelByDateRange(
            @Param("fromDate") Instant fromDate,
            @Param("toDate") Instant toDate
    );
}
