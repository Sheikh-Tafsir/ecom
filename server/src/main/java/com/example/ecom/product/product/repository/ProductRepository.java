package com.example.ecom.product.product.repository;

import com.example.ecom.product.product.enums.ProductStatus;
import com.example.ecom.product.product.model.Product;
import com.example.ecom.product.sale.dto.LowStockProductItem;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ProductRepository extends JpaRepository<Product, UUID> {

    @EntityGraph(attributePaths = {"images", "categories", "reviews"})
    @Query("select p from Product p where p.id = :id")
    Optional<Product> findDetailsById(UUID id);

    @EntityGraph(attributePaths = {"images", "categories"})
    @Query("select p from Product p where p.id = :id")
    Optional<Product> findEditById(UUID id);

    @EntityGraph(attributePaths = {"categories"})
    @Query("""
                SELECT DISTINCT p FROM Product p
                LEFT JOIN p.categories c
                WHERE p.deleted = false
                AND (:name IS NULL
                    OR p.name ILIKE CONCAT('%', CAST(:name AS string), '%')
                    OR p.description ILIKE CONCAT('%', CAST(:name AS string), '%')
                    OR (:altName IS NOT NULL AND (
                        p.name ILIKE CONCAT('%', CAST(:altName AS string), '%')
                        OR p.description ILIKE CONCAT('%', CAST(:altName AS string), '%')
                    )))
                AND (:category IS NULL OR c.name = :category)
                AND (:status IS NULL OR p.status <> :status)
                AND (:minPrice IS NULL OR p.price >= :minPrice)
                AND (:maxPrice IS NULL OR p.price <= :maxPrice)
                AND (:minRating IS NULL OR p.rating >= :minRating)
                AND (:inStock IS NULL OR :inStock = false OR (p.quantity > 0 AND p.status = com.example.ecom.product.product.enums.ProductStatus.AVAILABLE))
                AND p.createdAt BETWEEN :fromDate AND :toDate
            """)
    Page<Product> findAll(@Param("name") String name,
                          @Param("altName") String altName,
                          @Param("category") String category,
                          @Param("status") ProductStatus status,
                          @Param("minPrice") BigDecimal minPrice,
                          @Param("maxPrice") BigDecimal maxPrice,
                          @Param("minRating") BigDecimal minRating,
                          @Param("inStock") Boolean inStock,
                          @Param("fromDate") java.time.Instant fromDate,
                          @Param("toDate") java.time.Instant toDate,
                          Pageable pageable
    );

    @EntityGraph(attributePaths = {"categories"})
    @Query("""
                SELECT p FROM Product p
                WHERE p.deleted = false
                AND (:name IS NULL
                    OR p.name ILIKE CONCAT('%', CAST(:name AS string), '%')
                    OR p.description ILIKE CONCAT('%', CAST(:name AS string), '%')
                    OR (:altName IS NOT NULL AND (
                        p.name ILIKE CONCAT('%', CAST(:altName AS string), '%')
                        OR p.description ILIKE CONCAT('%', CAST(:altName AS string), '%')
                    )))
                AND (:status IS NULL OR p.status <> :status)
            """)
    List<Product> searchByName(@Param("name") String name,
                               @Param("altName") String altName,
                               @Param("status") ProductStatus status,
                               Pageable pageable
    );

    @Modifying
    @Query("""
                UPDATE Product p
                SET p.quantity = p.quantity - :qty,
                    p.status = CASE
                        WHEN (p.quantity - :qty) = 0 THEN com.example.ecom.product.product.enums.ProductStatus.STOCK_OUT
                        ELSE p.status
                    END
                WHERE p.id = :id
                  AND p.quantity >= :qty
                  AND p.deleted = false
                  AND p.status = com.example.ecom.product.product.enums.ProductStatus.AVAILABLE
            """)
    int decreaseStockIfAvailable(@Param("id") UUID id, @Param("qty") int qty);

    @org.springframework.data.jpa.repository.Modifying
    @Query("""
                UPDATE Product p
                SET p.quantity = p.quantity + :qty,
                    p.status = CASE
                        WHEN (p.quantity + :qty) <= 0 AND p.status = com.example.ecom.product.product.enums.ProductStatus.AVAILABLE
                            THEN com.example.ecom.product.product.enums.ProductStatus.STOCK_OUT
                        WHEN (p.quantity + :qty) > 0 AND p.status = com.example.ecom.product.product.enums.ProductStatus.STOCK_OUT
                            THEN com.example.ecom.product.product.enums.ProductStatus.AVAILABLE
                        ELSE p.status
                    END
                WHERE p.id = :id
                  AND p.deleted = false
            """)
    int increaseStock(@Param("id") UUID id, @Param("qty") int qty);

    @Query("""
                SELECT new com.example.ecom.product.sale.dto.LowStockProductItem(
                    p.id,
                    p.name,
                    p.quantity,
                    p.price,
                    p.status
                )
                FROM Product p
                WHERE p.deleted = false
                  AND p.status <> com.example.ecom.product.product.enums.ProductStatus.DISCONTINUED
                  AND p.quantity <= :threshold
                ORDER BY p.quantity ASC, p.name ASC
            """)
    List<LowStockProductItem> findLowStockProducts(@Param("threshold") int threshold, Pageable pageable);
}
