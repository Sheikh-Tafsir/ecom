package com.example.ecom.product.product.controller;

import com.example.ecom.common.dto.ApiResponse;
import com.example.ecom.common.dto.CustomUserDetails;
import com.example.ecom.common.service.MessageService;
import com.example.ecom.common.utils.ResponseUtils;
import com.example.ecom.product.product.dto.*;
import com.example.ecom.product.product.service.ProductService;
import com.example.ecom.product.product.validator.ProductValidator;
import com.example.ecom.product.review.dto.CreateReviewRequest;
import com.example.ecom.product.review.dto.ReviewResponse;
import com.example.ecom.product.review.service.ReviewService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.PastOrPresent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static com.example.ecom.common.utils.Utils.checkErrors;

@Slf4j
@RestController
@RequestMapping("/products")
@RequiredArgsConstructor
public class ProductController {

    private final ProductValidator productValidator;

    private final ProductService productService;

    private final ReviewService reviewService;

    private final MessageService messageService;

    @GetMapping
    public ResponseEntity<ApiResponse<Page<ProductListResponse>>> findAll(Pageable pageable,
                                                                          @RequestParam(required = false) String name,
                                                                          @RequestParam(required = false) String category,
                                                                          @RequestParam(required = false) @PastOrPresent LocalDate fromDate,
                                                                          @RequestParam(required = false) @PastOrPresent LocalDate toDate,
                                                                          @RequestParam(required = false) BigDecimal minPrice,
                                                                          @RequestParam(required = false) BigDecimal maxPrice,
                                                                          @RequestParam(required = false) BigDecimal minRating,
                                                                          @RequestParam(required = false) Boolean inStock,
                                                                          @AuthenticationPrincipal CustomUserDetails userDetails) {

        Page<ProductListResponse> products = productService.findAll(
                pageable, name, category, fromDate, toDate, minPrice, maxPrice, minRating, inStock, userDetails);
        return ResponseUtils.ok(products, messageService.get("successfully.found", "Product List"));
    }

    @GetMapping("/search")
    public ResponseEntity<ApiResponse<List<ProductListResponse>>> search(@RequestParam String name) {
        List<ProductListResponse> products = productService.search(name);
        return ResponseUtils.ok(products, messageService.get("successfully.found", "Product Search"));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<ProductResponse>> findById(@PathVariable UUID id) {
        ProductResponse product = productService.findById(id);
        return ResponseUtils.ok(product, messageService.get("successfully.found", "Product"));
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<UUID>> create(@Valid @ModelAttribute CreateProductRequest productRequest,
                                                                   BindingResult bindingResult) throws IOException {

        productValidator.validateCreate(productRequest, bindingResult);
        checkErrors(bindingResult);

        UUID id = productService.create(productRequest);
        return ResponseUtils.created(id, messageService.get("entity.creating", "Product"));
    }

    @GetMapping("/{id}/edit")
    public ResponseEntity<ApiResponse<ProductEditResponse>> findEditById(@PathVariable UUID id) {
        ProductEditResponse product = productService.findEditById(id);
        return ResponseUtils.ok(product, messageService.get("successfully.found", "Product"));
    }

    @PutMapping(value = "/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<ProductEditResponse>> update(@PathVariable UUID id,
                                                                   @Valid @ModelAttribute UpdateProductRequest productRequest,
                                                                   BindingResult bindingResult) throws IOException {

        productValidator.validateUpdate(productRequest, bindingResult);
        checkErrors(bindingResult);

        productService.update(id, productRequest);
        return ResponseUtils.ok(messageService.get("successfully.updated", "Product"));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        productService.delete(id);
        return ResponseUtils.ok(messageService.get("successfully.deleted", "Product"));
    }

    @GetMapping("/{id}/reviews")
    public ResponseEntity<ApiResponse<Page<ReviewResponse>>> getReviews(@PathVariable UUID id,
                                                                        Pageable pageable) {

        Page<ReviewResponse> reviews = reviewService.findAllByProduct(id, pageable);
        return ResponseUtils.ok(reviews, messageService.get("successfully.found", "Reviews"));
    }

    @GetMapping("/{id}/reviews/me")
    public ResponseEntity<ApiResponse<ReviewResponse>> getMyReview(@PathVariable UUID id,
                                                                   @AuthenticationPrincipal CustomUserDetails userDetails) {
        ReviewResponse review = reviewService.findMyReview(id, userDetails);
        return ResponseUtils.ok(review, messageService.get("successfully.found", "Review"));
    }
    @PostMapping("/{id}/review")
    public ResponseEntity<ApiResponse<Void>> addReview(@PathVariable UUID id,
                                                       @Valid @RequestBody CreateReviewRequest request,
                                                       @AuthenticationPrincipal CustomUserDetails userDetails) {

        log.info("request: {}", request);
        reviewService.create(id, request, userDetails);
        return ResponseUtils.created(messageService.get("entity.creating", "Review"));
    }
}
