package com.example.ecom.product.sale;

import com.example.ecom.product.sale.dto.SaleAnalyticsRow;
import com.example.ecom.product.sale.model.Sale;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Repository
public interface SaleRepository extends JpaRepository<Sale, UUID> {

    @EntityGraph(attributePaths = {"product", "product.images"})
    @Query("""
                SELECT DISTINCT s
                FROM Sale s
                JOIN s.product p
                WHERE s.createdAt BETWEEN :fromDate AND :toDate
                  AND (:productId IS NULL OR p.id = :productId)
                  AND (:productName IS NULL OR LOWER(CAST(p.name AS string)) LIKE LOWER(CONCAT('%', CAST(:productName AS string), '%')))
            """)
    Page<Sale> findAllByMonth(
            @Param("fromDate") Instant fromDate,
            @Param("toDate") Instant toDate,
            @Param("productId") UUID productId,
            @Param("productName") String productName,
            Pageable pageable
    );

    @Query("""
                SELECT new com.example.ecom.product.sale.dto.SaleAnalyticsRow(
                    p.id,
                    p.name,
                    s.quantity,
                    s.profit,
                    COALESCE(oi.unitPrice, p.price),
                    s.createdAt
                )
                FROM Sale s
                JOIN s.product p
                LEFT JOIN s.order o
                LEFT JOIN com.example.ecom.order.model.OrderItem oi ON oi.order = o AND oi.product = p
                WHERE s.createdAt BETWEEN :fromDate AND :toDate
                  AND (:productId IS NULL OR p.id = :productId)
                  AND (:productName IS NULL OR LOWER(CAST(p.name AS string)) LIKE LOWER(CONCAT('%', CAST(:productName AS string), '%')))
                ORDER BY s.createdAt ASC
            """)
    List<SaleAnalyticsRow> findAnalyticsRows(
            @Param("fromDate") Instant fromDate,
            @Param("toDate") Instant toDate,
            @Param("productId") UUID productId,
            @Param("productName") String productName
    );
}
