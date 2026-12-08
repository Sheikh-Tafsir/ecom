package com.example.ecom.product.wishlist.repository;

import com.example.ecom.product.wishlist.model.Wishlist;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface WishlistRepository extends JpaRepository<Wishlist, UUID> {

    @EntityGraph(attributePaths = {"product", "product.categories"})
    List<Wishlist> findAllByUser_IdOrderByCreatedAtDesc(UUID userId);

    @Query("SELECT w.product.id FROM Wishlist w WHERE w.user.id = :userId AND w.product.deleted = false AND w.product.status <> com.example.ecom.product.product.enums.ProductStatus.DISCONTINUED")
    List<UUID> findProductIdsByUserId(@Param("userId") UUID userId);

    Optional<Wishlist> findByUser_IdAndProduct_Id(UUID userId, UUID productId);

    boolean existsByUser_IdAndProduct_Id(UUID userId, UUID productId);
}
