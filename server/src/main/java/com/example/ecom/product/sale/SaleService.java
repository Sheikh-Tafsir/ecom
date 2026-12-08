package com.example.ecom.product.sale;

import com.example.ecom.common.dto.DateRangeDto;
import com.example.ecom.order.enums.OrderStatus;
import com.example.ecom.order.model.Order;
import com.example.ecom.order.repository.OrderRepository;
import com.example.ecom.product.product.model.Product;
import com.example.ecom.product.product.repository.ProductRepository;
import com.example.ecom.product.sale.dto.*;
import com.example.ecom.product.sale.model.Sale;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;

import static com.example.ecom.common.utils.DateUtils.*;
import static com.example.ecom.common.utils.Utils.getValidPageable;

@Service
@RequiredArgsConstructor
public class SaleService {

    private static final int TOP_PRODUCTS_LIMIT = 8;
    private static final int LOW_STOCK_ALERTS_LIMIT = 12;

    private static final List<OrderStatus> FUNNEL_STATUSES = List.of(
            OrderStatus.PENDING,
            OrderStatus.ACCEPTED,
            OrderStatus.SHIPPED,
            OrderStatus.DELIVERED,
            OrderStatus.COMPLETED,
            OrderStatus.CANCELLED,
            OrderStatus.REJECTED,
            OrderStatus.RETURNED,
            OrderStatus.REFUNDED
    );

    private final SaleRepository saleRepository;
    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;

    @PreAuthorize("hasAuthority(T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @Transactional(readOnly = true)
    public Page<SaleResponse> findAll(LocalDate fromDate, LocalDate toDate, UUID productId, String productName, Pageable pageable) {
        DateRangeDto dateRange = resolveDates(fromDate, toDate);
        String normalizedProduct = productName != null && !productName.isBlank() ? productName.trim() : null;

        return saleRepository.findAllByMonth(dateRange.fromDate(), dateRange.toDate(), productId, normalizedProduct, getValidPageable(pageable))
                .map(SaleResponse::new);
    }

    @PreAuthorize("hasAuthority(T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @Transactional(readOnly = true)
    public SaleAnalyticsResponse getAnalytics(LocalDate fromDate,
                                              LocalDate toDate,
                                              UUID productId,
                                              String productName,
                                              int lowStockThreshold) {
        DateRangeDto dateRange = resolveDates(fromDate, toDate);
        String normalizedProduct = productName != null && !productName.isBlank() ? productName.trim() : null;
        int clampedThreshold = Math.max(1, Math.min(100, lowStockThreshold));

        List<SaleAnalyticsRow> rows = saleRepository.findAnalyticsRows(
                dateRange.fromDate(),
                dateRange.toDate(),
                productId,
                normalizedProduct
        );

        BigDecimal totalProfit = BigDecimal.ZERO;
        BigDecimal totalRevenue = BigDecimal.ZERO;
        long totalUnits = 0L;

        Map<UUID, ProductAccumulator> byProduct = new LinkedHashMap<>();
        Map<String, TrendAccumulator> byDay = new TreeMap<>();

        for (SaleAnalyticsRow row : rows) {
            BigDecimal rowProfit = row.profit() != null ? row.profit() : BigDecimal.ZERO;
            BigDecimal unitPrice = row.unitPrice() != null ? row.unitPrice() : BigDecimal.ZERO;
            BigDecimal rowRevenue = unitPrice.multiply(BigDecimal.valueOf(row.quantity()));

            totalProfit = totalProfit.add(rowProfit);
            totalRevenue = totalRevenue.add(rowRevenue);
            totalUnits += row.quantity();

            if (row.productId() != null) {
                ProductAccumulator pAcc = byProduct.computeIfAbsent(
                        row.productId(),
                        id -> new ProductAccumulator(id, row.productName())
                );
                pAcc.add(rowProfit, rowRevenue, row.quantity());
            }

            if (row.createdAt() != null) {
                String dayKey = row.createdAt().atZone(ZoneOffset.UTC).toLocalDate().toString();
                byDay.computeIfAbsent(dayKey, k -> new TrendAccumulator())
                        .add(rowProfit, rowRevenue, row.quantity());
            }
        }

        long saleCount = rows.size();
        BigDecimal avgProfit = saleCount > 0
                ? totalProfit.divide(BigDecimal.valueOf(saleCount), 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        List<TopProductPerformance> topProducts = byProduct.values().stream()
                .map(ProductAccumulator::toDto)
                .sorted(Comparator.comparing(TopProductPerformance::profit).reversed())
                .limit(TOP_PRODUCTS_LIMIT)
                .toList();

        List<SalesTrendPoint> profitTrend = byDay.entrySet().stream()
                .map(e -> new SalesTrendPoint(
                        e.getKey(),
                        e.getValue().profit.setScale(2, RoundingMode.HALF_UP),
                        e.getValue().revenue.setScale(2, RoundingMode.HALF_UP),
                        e.getValue().units
                ))
                .toList();

        List<OrderFunnelItem> orderFunnel = buildOrderFunnel(
                orderRepository.countFunnelByDateRange(dateRange.fromDate(), dateRange.toDate())
        );

        List<LowStockProductItem> lowStockAlerts = productRepository.findLowStockProducts(
                clampedThreshold,
                PageRequest.of(0, LOW_STOCK_ALERTS_LIMIT)
        );

        return new SaleAnalyticsResponse(
                totalProfit.setScale(2, RoundingMode.HALF_UP),
                totalRevenue.setScale(2, RoundingMode.HALF_UP),
                avgProfit,
                totalUnits,
                saleCount,
                topProducts,
                profitTrend,
                orderFunnel,
                lowStockAlerts
        );
    }

    private List<OrderFunnelItem> buildOrderFunnel(List<OrderFunnelItem> rawCounts) {
        Map<OrderStatus, OrderFunnelItem> map = new EnumMap<>(OrderStatus.class);
        if (rawCounts != null) {
            for (OrderFunnelItem item : rawCounts) {
                if (item.status() != null) {
                    map.put(item.status(), item);
                }
            }
        }

        List<OrderFunnelItem> funnel = new ArrayList<>();
        for (OrderStatus status : FUNNEL_STATUSES) {
            OrderFunnelItem existing = map.get(status);
            funnel.add(existing != null ? existing : new OrderFunnelItem(status, 0L, BigDecimal.ZERO));
        }

        OrderFunnelItem lostItem = map.get(OrderStatus.LOST);
        if (lostItem != null && lostItem.count() > 0) {
            funnel.add(lostItem);
        }
        return funnel;
    }

    private static final class ProductAccumulator {
        private final UUID productId;
        private final String name;
        private BigDecimal profit = BigDecimal.ZERO;
        private BigDecimal revenue = BigDecimal.ZERO;
        private long units = 0L;

        private ProductAccumulator(UUID productId, String name) {
            this.productId = productId;
            this.name = name != null ? name : "Unknown Product";
        }

        private void add(BigDecimal p, BigDecimal r, int q) {
            profit = profit.add(p);
            revenue = revenue.add(r);
            units += q;
        }

        private TopProductPerformance toDto() {
            return new TopProductPerformance(
                    productId,
                    name,
                    profit.setScale(2, RoundingMode.HALF_UP),
                    revenue.setScale(2, RoundingMode.HALF_UP),
                    units
            );
        }
    }

    private static final class TrendAccumulator {
        private BigDecimal profit = BigDecimal.ZERO;
        private BigDecimal revenue = BigDecimal.ZERO;
        private long units = 0L;

        private void add(BigDecimal p, BigDecimal r, int q) {
            profit = profit.add(p);
            revenue = revenue.add(r);
            units += q;
        }
    }

    @Transactional
    public Sale add(Product product, Order order, int quantity, BigDecimal unitProfit) {
        Sale sale = new Sale();
        sale.setProduct(product);
        sale.setOrder(order);
        sale.setQuantity(quantity);
        sale.setProfit(unitProfit.multiply(BigDecimal.valueOf(quantity)));

        return sale;
    }

    @Transactional
    public void createAll(List<Sale> sales) {
        saleRepository.saveAll(sales);
    }
}
