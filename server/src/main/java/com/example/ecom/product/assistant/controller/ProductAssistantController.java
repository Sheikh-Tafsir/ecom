package com.example.ecom.product.assistant.controller;

import com.example.ecom.common.dto.ApiResponse;
import com.example.ecom.common.service.MessageService;
import com.example.ecom.common.utils.ResponseUtils;
import com.example.ecom.product.assistant.dto.ProductFilterChatRequest;
import com.example.ecom.product.assistant.dto.ProductFilterChatResponse;
import com.example.ecom.product.assistant.service.GeminiProductFilterService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/products/assistant")
@RequiredArgsConstructor
public class ProductAssistantController {

    private final GeminiProductFilterService geminiProductFilterService;

    private final MessageService messageService;

    @PostMapping("/filter")
    public ResponseEntity<ApiResponse<ProductFilterChatResponse>> suggestFilters(
            @Valid @RequestBody ProductFilterChatRequest request) {
        ProductFilterChatResponse response = geminiProductFilterService.suggestFilters(request);
        return ResponseUtils.ok(response, messageService.get("successfully.found", "Product Filters"));
    }
}
