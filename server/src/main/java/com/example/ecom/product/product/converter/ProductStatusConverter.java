package com.example.ecom.product.product.converter;

import com.example.ecom.product.product.enums.ProductStatus;
import org.jspecify.annotations.NonNull;
import org.springframework.core.convert.converter.Converter;
import org.springframework.stereotype.Component;

@Component
public class ProductStatusConverter implements Converter<String, ProductStatus> {

    @Override
    public ProductStatus convert(@NonNull String source) {
        return ProductStatus.fromValue(source);
    }
}
