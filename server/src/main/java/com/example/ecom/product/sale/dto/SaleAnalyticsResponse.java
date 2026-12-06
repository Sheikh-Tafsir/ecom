package com.example.ecom.product.sale.dto;

import java.math.BigDecimal;
import java.util.List;

public record SaleAnalyticsResponse(
        BigDecimal totalProfit,
        BigDecimal totalRevenue,
        BigDecimal avgProfit,
        long totalUnits,
        long saleCount,
        List<TopProductPerformance> topProducts,
        List<SalesTrendPoint> profitTrend,
        List<OrderFunnelItem> orderFunnel,
        List<LowStockProductItem> lowStockAlerts
) {
    public SaleAnalyticsResponse {
        topProducts = topProducts == null ? List.of() : List.copyOf(topProducts);
        profitTrend = profitTrend == null ? List.of() : List.copyOf(profitTrend);
        orderFunnel = orderFunnel == null ? List.of() : List.copyOf(orderFunnel);
        lowStockAlerts = lowStockAlerts == null ? List.of() : List.copyOf(lowStockAlerts);
    }
}
