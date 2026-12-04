package com.example.ecom.product.wishlist.controller;

import com.example.ecom.common.dto.ApiResponse;
import com.example.ecom.common.dto.CustomUserDetails;
import com.example.ecom.common.service.MessageService;
import com.example.ecom.common.utils.ResponseUtils;
import com.example.ecom.product.product.dto.ProductListResponse;
import com.example.ecom.product.wishlist.dto.WishlistToggleResponse;
import com.example.ecom.product.wishlist.service.WishlistService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/wishlists")
@RequiredArgsConstructor
public class WishlistController {

    private final WishlistService wishlistService;

    private final MessageService messageService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<ProductListResponse>>> getMyWishlist(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        List<ProductListResponse> items = wishlistService.getMyWishlist(userDetails);
        return ResponseUtils.ok(items, messageService.get("successfully.found", "Wishlist"));
    }

    @GetMapping("/ids")
    public ResponseEntity<ApiResponse<List<UUID>>> getMyWishlistIds(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        List<UUID> ids = wishlistService.getMyWishlistIds(userDetails);
        return ResponseUtils.ok(ids, messageService.get("successfully.found", "Wishlist IDs"));
    }

    @PostMapping("/{productId}/toggle")
    public ResponseEntity<ApiResponse<WishlistToggleResponse>> toggle(
            @PathVariable UUID productId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        WishlistToggleResponse response = wishlistService.toggle(productId, userDetails);
        return ResponseUtils.ok(response, messageService.get("successfully.updated", "Wishlist"));
    }

    @PostMapping("/{productId}")
    public ResponseEntity<ApiResponse<Void>> add(
            @PathVariable UUID productId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        wishlistService.add(productId, userDetails);
        return ResponseUtils.created(messageService.get("successfully.created", "Wishlist item"));
    }

    @DeleteMapping("/{productId}")
    public ResponseEntity<ApiResponse<Void>> remove(
            @PathVariable UUID productId,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        wishlistService.remove(productId, userDetails);
        return ResponseUtils.ok(messageService.get("successfully.deleted", "Wishlist item"));
    }
}
