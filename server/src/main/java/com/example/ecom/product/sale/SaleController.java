package com.example.ecom.product.sale;

import com.example.ecom.common.dto.ApiResponse;
import com.example.ecom.common.service.MessageService;
import com.example.ecom.common.utils.ResponseUtils;
import com.example.ecom.product.sale.dto.SaleAnalyticsResponse;
import com.example.ecom.product.sale.dto.SaleResponse;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.PastOrPresent;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/sales")
public class SaleController {

    private final SaleService saleService;

    private final MessageService messageService;

    @GetMapping
    public ResponseEntity<ApiResponse<Page<SaleResponse>>> findAll(@RequestParam(required = false) @PastOrPresent LocalDate fromDate,
                                                                   @RequestParam(required = false) @PastOrPresent LocalDate toDate,
                                                                   @RequestParam(required = false) UUID productId,
                                                                   @RequestParam(required = false) String productName,
                                                                   Pageable pageable) {

        Page<SaleResponse> sales = saleService.findAll(fromDate, toDate, productId, productName, pageable);
        return ResponseUtils.ok(sales, messageService.get("successfully.found", "Sales"));
    }

    @GetMapping("/analytics")
    public ResponseEntity<ApiResponse<SaleAnalyticsResponse>> getAnalytics(
            @RequestParam(required = false) @PastOrPresent LocalDate fromDate,
            @RequestParam(required = false) @PastOrPresent LocalDate toDate,
            @RequestParam(required = false) UUID productId,
            @RequestParam(required = false) String productName,
            @RequestParam(defaultValue = "10") @Min(1) @Max(100) int lowStockThreshold) {

        SaleAnalyticsResponse analytics = saleService.getAnalytics(fromDate, toDate, productId, productName, lowStockThreshold);
        return ResponseUtils.ok(analytics, messageService.get("successfully.found", "Sales Analytics"));
    }
}
