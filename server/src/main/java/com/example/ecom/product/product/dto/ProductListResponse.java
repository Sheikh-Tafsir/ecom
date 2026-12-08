package com.example.ecom.product.product.dto;

import com.example.ecom.product.category.model.Category;
import com.example.ecom.product.product.enums.ProductStatus;
import com.example.ecom.product.product.model.Product;
import lombok.*;

import java.math.BigDecimal;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ProductListResponse {

    UUID id;
    String name;
    BigDecimal price;
    BigDecimal rating;
    int quantity;
    ProductStatus status;
    String image;
    Set<String> categories;

    public ProductListResponse(Product product) {
        id = product.getId();
        name = product.getName();
        price = product.getPrice();
        rating = product.getRating();
        quantity = product.getQuantity();
        status = product.getStatus();
        image = product.getFirstImage();
        categories = product.getCategories().stream()
                .map(Category::getName)
                .collect(Collectors.toSet());
    }
}
