package com.example.ecom.product.wishlist.dto;

import java.util.UUID;

public record WishlistToggleResponse(UUID productId, boolean wishlisted) {
}
