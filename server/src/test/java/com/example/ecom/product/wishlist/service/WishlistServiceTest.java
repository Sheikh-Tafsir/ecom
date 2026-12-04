package com.example.ecom.product.wishlist.service;

import com.example.ecom.common.dto.CustomUserDetails;
import com.example.ecom.product.category.model.Category;
import com.example.ecom.product.product.dto.ProductListResponse;
import com.example.ecom.product.product.enums.ProductStatus;
import com.example.ecom.product.product.model.Product;
import com.example.ecom.product.product.service.ProductService;
import com.example.ecom.product.wishlist.dto.WishlistToggleResponse;
import com.example.ecom.product.wishlist.model.Wishlist;
import com.example.ecom.product.wishlist.repository.WishlistRepository;
import com.example.ecom.user.user.model.User;
import com.example.ecom.user.user.service.UserService;
import jakarta.validation.ValidationException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class WishlistServiceTest {

    @Mock
    private WishlistRepository wishlistRepository;

    @Mock
    private ProductService productService;

    @Mock
    private UserService userService;

    @InjectMocks
    private WishlistService wishlistService;

    private static final UUID USER_ID = UUID.fromString("11111111-1111-1111-1111-111111111111");
    private static final UUID PRODUCT_ID = UUID.fromString("22222222-2222-2222-2222-222222222222");

    private CustomUserDetails userDetails;
    private User user;
    private Product activeProduct;
    private Wishlist wishlist;

    @BeforeEach
    void setUp() {
        userDetails = new CustomUserDetails(USER_ID, "shopper@example.com", true, List.of());

        user = new User();
        user.setId(USER_ID);
        user.setName("Shopper");

        Category category = new Category();
        category.setId(UUID.randomUUID());
        category.setName("Audio");

        activeProduct = new Product();
        activeProduct.setId(PRODUCT_ID);
        activeProduct.setName("Studio Headphones");
        activeProduct.setPrice(new BigDecimal("199.99"));
        activeProduct.setQuantity(10);
        activeProduct.setStatus(ProductStatus.AVAILABLE);
        activeProduct.setDeleted(false);
        activeProduct.setCategories(Set.of(category));

        wishlist = new Wishlist(user, activeProduct);
        wishlist.setId(UUID.randomUUID());
    }

    @Test
    @DisplayName("getMyWishlist should return only active non-deleted wishlisted products")
    void getMyWishlist_mixedProducts_returnsOnlyActiveProducts() {
        Product discontinued = new Product();
        discontinued.setId(UUID.randomUUID());
        discontinued.setName("Old Item");
        discontinued.setStatus(ProductStatus.DISCONTINUED);
        discontinued.setDeleted(true);

        Wishlist inactiveEntry = new Wishlist(user, discontinued);

        when(wishlistRepository.findAllByUser_IdOrderByCreatedAtDesc(USER_ID))
                .thenReturn(List.of(wishlist, inactiveEntry));

        List<ProductListResponse> result = wishlistService.getMyWishlist(userDetails);

        assertEquals(1, result.size());
        assertEquals(PRODUCT_ID, result.get(0).getId());
        verify(wishlistRepository).findAllByUser_IdOrderByCreatedAtDesc(USER_ID);
    }

    @Test
    @DisplayName("getMyWishlistIds should return product IDs for user")
    void getMyWishlistIds_existingEntries_returnsProductIds() {
        when(wishlistRepository.findProductIdsByUserId(USER_ID)).thenReturn(List.of(PRODUCT_ID));

        List<UUID> ids = wishlistService.getMyWishlistIds(userDetails);

        assertEquals(List.of(PRODUCT_ID), ids);
        verify(wishlistRepository).findProductIdsByUserId(USER_ID);
    }

    @Test
    @DisplayName("toggle should remove item and return wishlisted false when already present")
    void toggle_existingItem_removesAndReturnsFalse() {
        when(wishlistRepository.findByUser_IdAndProduct_Id(USER_ID, PRODUCT_ID))
                .thenReturn(Optional.of(wishlist));

        WishlistToggleResponse response = wishlistService.toggle(PRODUCT_ID, userDetails);

        assertEquals(PRODUCT_ID, response.productId());
        assertFalse(response.wishlisted());
        verify(wishlistRepository).delete(wishlist);
        verify(wishlistRepository, never()).save(any());
    }

    @Test
    @DisplayName("toggle should add item and return wishlisted true when absent")
    void toggle_newItem_savesAndReturnsTrue() {
        when(wishlistRepository.findByUser_IdAndProduct_Id(USER_ID, PRODUCT_ID))
                .thenReturn(Optional.empty());
        when(productService.findByIdHelper(PRODUCT_ID)).thenReturn(activeProduct);
        when(userService.findByIdHelper(USER_ID)).thenReturn(user);

        WishlistToggleResponse response = wishlistService.toggle(PRODUCT_ID, userDetails);

        assertEquals(PRODUCT_ID, response.productId());
        assertTrue(response.wishlisted());
        verify(wishlistRepository).save(any(Wishlist.class));
    }

    @Test
    @DisplayName("toggle should reject inactive or discontinued products")
    void toggle_inactiveProduct_throwsValidationException() {
        activeProduct.setStatus(ProductStatus.DISCONTINUED);
        when(wishlistRepository.findByUser_IdAndProduct_Id(USER_ID, PRODUCT_ID))
                .thenReturn(Optional.empty());
        when(productService.findByIdHelper(PRODUCT_ID)).thenReturn(activeProduct);

        assertThrows(ValidationException.class, () -> wishlistService.toggle(PRODUCT_ID, userDetails));
        verify(wishlistRepository, never()).save(any());
    }

    @Test
    @DisplayName("add should be idempotent when product is already wishlisted")
    void add_alreadyWishlisted_doesNotDuplicate() {
        when(wishlistRepository.existsByUser_IdAndProduct_Id(USER_ID, PRODUCT_ID)).thenReturn(true);

        wishlistService.add(PRODUCT_ID, userDetails);

        verify(wishlistRepository, never()).save(any());
    }

    @Test
    @DisplayName("remove should delete wishlist entry when present")
    void remove_existingItem_deletesEntry() {
        when(wishlistRepository.findByUser_IdAndProduct_Id(USER_ID, PRODUCT_ID))
                .thenReturn(Optional.of(wishlist));

        wishlistService.remove(PRODUCT_ID, userDetails);

        verify(wishlistRepository).delete(wishlist);
    }
}
