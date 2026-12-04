package com.example.ecom.product.wishlist.service;

import com.example.ecom.common.dto.CustomUserDetails;
import com.example.ecom.product.product.dto.ProductListResponse;
import com.example.ecom.product.product.model.Product;
import com.example.ecom.product.product.service.ProductService;
import com.example.ecom.product.wishlist.dto.WishlistToggleResponse;
import com.example.ecom.product.wishlist.model.Wishlist;
import com.example.ecom.product.wishlist.repository.WishlistRepository;
import com.example.ecom.user.user.model.User;
import com.example.ecom.user.user.service.UserService;
import jakarta.validation.ValidationException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class WishlistService {

    private final WishlistRepository wishlistRepository;

    private final ProductService productService;

    private final UserService userService;

    @Transactional(readOnly = true)
    public List<ProductListResponse> getMyWishlist(CustomUserDetails userDetails) {
        return wishlistRepository.findAllByUser_IdOrderByCreatedAtDesc(userDetails.getId())
                .stream()
                .map(Wishlist::getProduct)
                .filter(product -> product != null && !product.isNotActive())
                .map(ProductListResponse::new)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<UUID> getMyWishlistIds(CustomUserDetails userDetails) {
        return wishlistRepository.findProductIdsByUserId(userDetails.getId());
    }

    @Transactional
    public WishlistToggleResponse toggle(UUID productId, CustomUserDetails userDetails) {
        Optional<Wishlist> existing = wishlistRepository.findByUser_IdAndProduct_Id(userDetails.getId(), productId);
        if (existing.isPresent()) {
            wishlistRepository.delete(existing.get());
            return new WishlistToggleResponse(productId, false);
        }

        createWishlistItem(productId, userDetails.getId());
        return new WishlistToggleResponse(productId, true);
    }

    @Transactional
    public void add(UUID productId, CustomUserDetails userDetails) {
        if (wishlistRepository.existsByUser_IdAndProduct_Id(userDetails.getId(), productId)) {
            return;
        }
        createWishlistItem(productId, userDetails.getId());
    }

    @Transactional
    public void remove(UUID productId, CustomUserDetails userDetails) {
        wishlistRepository.findByUser_IdAndProduct_Id(userDetails.getId(), productId)
                .ifPresent(wishlistRepository::delete);
    }

    private void createWishlistItem(UUID productId, UUID userId) {
        Product product = productService.findByIdHelper(productId);
        if (product.isNotActive()) {
            throw new ValidationException("Discontinued or deleted product cannot be added to wishlist");
        }

        User user = userService.findByIdHelper(userId);
        Wishlist wishlist = new Wishlist();
        wishlist.setUser(user);
        wishlist.setProduct(product);
        wishlistRepository.save(wishlist);
    }
}
