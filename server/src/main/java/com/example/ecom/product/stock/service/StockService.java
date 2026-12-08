package com.example.ecom.product.stock.service;

import com.example.ecom.common.dto.DateRangeDto;
import com.example.ecom.order.model.Order;
import com.example.ecom.product.product.model.Product;
import com.example.ecom.product.stock.model.Stock;
import com.example.ecom.product.stock.model.StockItem;
import com.example.ecom.product.sale.model.Sale;
import com.example.ecom.common.service.IdempotencyService;
import com.example.ecom.common.service.MessageService;
import com.example.ecom.product.product.service.ProductService;
import com.example.ecom.product.stock.dto.*;
import com.example.ecom.product.sale.SaleService;
import com.example.ecom.product.stock.repository.StockItemRepository;
import com.example.ecom.product.stock.repository.StockRepository;
import jakarta.persistence.EntityNotFoundException;
import jakarta.validation.ValidationException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static com.example.ecom.common.utils.DateUtils.resolveDates;
import static com.example.ecom.common.utils.Utils.getValidPageable;

@Service
@RequiredArgsConstructor
public class StockService {

    private final StockRepository stockRepository;

    private final StockItemRepository stockItemRepository;

    private final ProductService productService;

    private final SaleService saleService;

    private final MessageService messageService;

    private final IdempotencyService idempotencyService;

    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    public Page<StockListResponse> findAll(LocalDate fromDate, LocalDate toDate, String productName, Pageable pageable) {
        DateRangeDto dateRange = resolveDates(fromDate, toDate);
        return stockRepository.findAll(dateRange.fromDate(), dateRange.toDate(), productName, getValidPageable(pageable)).map(StockListResponse::new);
    }

    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    public StockResponse findById(UUID id) {
        Stock stock = stockRepository.findDetailsById(id)
                .orElseThrow(() -> new EntityNotFoundException(messageService.get("error.entity.not.found", "Stock", id)));
        return new StockResponse(stock);
    }

    @PreAuthorize("hasAuthority(T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @Transactional
    public UUID create(CreateStockRequest request, String idempotencyKey) {
        Object cachedResponse = idempotencyService.getCachedResponse(idempotencyKey, request);
        if (cachedResponse != null) {
            return (UUID) cachedResponse;
        }

        Stock stock = new Stock();

        request.items().forEach(itemRequest -> {
            Product product = productService.updateForStock(itemRequest);

            stock.addItem(product, itemRequest.quantity(), itemRequest.purchasePrice());
        });

        stockRepository.save(stock);

        if (idempotencyKey != null) {
            if (TransactionSynchronizationManager.isSynchronizationActive()) {
                TransactionSynchronizationManager.registerSynchronization(
                        new TransactionSynchronization() {
                            @Override
                            public void afterCommit() {
                                idempotencyService.save(idempotencyKey, request, stock.getId());
                            }
                        }
                );
            } else {
                idempotencyService.save(idempotencyKey, request, stock.getId());
            }
        }

        return stock.getId();
    }

    @PreAuthorize("hasAuthority(T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @Transactional
    public StockResponse update(UUID id, UpdateStockRequest request) {
        Stock stock = findByIdHelper(id);

        List<StockItem> removedItems = stock.getItems().stream()
                .filter(item -> request.items().stream()
                        .noneMatch(itemRequest ->
                                item.getId().equals(itemRequest.id())
                        )
                )
                .toList();

        removedItems.forEach(item -> {
            decreaseProductQuantity(item.getProduct(), item.getRemaining());
            stock.removeItem(item);
        });

        request.items().forEach(itemRequest ->
                updateItem(stock, itemRequest)
        );

        stock.calculateTotal();

        return new StockResponse(stockRepository.save(stock));
    }

    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    public Page<StockItemResponse> findAllItems(LocalDate fromDate, LocalDate toDate, UUID productId, String productName, Pageable pageable) {
        DateRangeDto dateRange = resolveDates(fromDate, toDate);
        return stockItemRepository.findAll(dateRange.fromDate(), dateRange.toDate(), productId, productName, getValidPageable(pageable)).map(StockItemResponse::new);
    }

    @PreAuthorize("hasAuthority(T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @Transactional
    public StockResponse addItem(UUID stockId, CreateStockItemRequest request) {
        Stock stock = findByIdHelper(stockId);
        ensureProductDoesNotExist(stock, request.productId());
        addItem(stock, request);

        return new StockResponse(stockRepository.save(stock));
    }

    @PreAuthorize("hasAuthority(T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @Transactional
    public StockResponse updateItem(UUID stockId, UUID itemId, UpdateStockItemRequest request) {
        Stock stock = findByIdHelper(stockId);
        updateItem(stock, itemId, request);
        stock.calculateTotal();

        return new StockResponse(stockRepository.save(stock));
    }

    @PreAuthorize("hasAuthority(T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @Transactional
    public StockResponse removeItem(UUID stockId, UUID itemId) {
        Stock stock = findByIdHelper(stockId);
        StockItem item = getItem(stock, itemId);
        decreaseProductQuantity(item.getProduct(), item.getRemaining());
        stock.removeItem(item);

        return new StockResponse(stockRepository.save(stock));
    }

    @PreAuthorize("hasAuthority(T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @Transactional
    public void delete(UUID id) {
        Stock stock = findByIdHelper(id);
        stock.getItems().forEach(item ->
                decreaseProductQuantity(item.getProduct(), item.getRemaining())
        );

        stockRepository.delete(stock);
    }

    // -- helpers --
    @Transactional
    public void consume(Product product, int quantityToConsume, Order order) {
        List<StockItem> stockItems = stockItemRepository.findAvailableByProductIdOrderByOldest(product.getId());

        List<Sale> sales = new ArrayList<>();

        for (StockItem item : stockItems) {
            if (quantityToConsume <= 0) {
                break;
            }

            int available = item.getRemaining();
            int consumed = Math.min(available, quantityToConsume);

            item.setRemaining(available - consumed);
            quantityToConsume -= consumed;

            sales.add(saleService.add(product, order, consumed, product.getPrice().subtract(item.getPurchasePrice())));
        }

        if (quantityToConsume > 0) {
            throw new ValidationException("Insufficient stock for product id: " + product.getId());
        }

        if (!sales.isEmpty()) {
            saleService.createAll(sales);
        }
    }

    private Stock findByIdHelper(UUID id) {
        return stockRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException(messageService.get("error.entity.not.found", "Stock", id)));
    }

    private void addItem(Stock stock, CreateStockItemRequest request) {
        Product product = productService.findByIdHelper(request.productId());
        if (product.isNotActive()) {
            throw new ValidationException("Cannot add stock for discontinued product: " + product.getId());
        }
        productService.increaseQuantity(product, request.quantity());
        stock.addItem(product, request.quantity(), request.purchasePrice());
    }

    private void decreaseProductQuantity(Product product, int quantity) {
        if (product.getQuantity() < quantity) {
            throw new ValidationException("Product stock is not available for product id: " + product.getId());
        }

        productService.increaseQuantity(product, quantity * -1);
    }

    private void updateItem(Stock stock, UpdateStockItemRequest request) {
        updateItem(stock, request.id(), request);
    }

    private void ensureProductDoesNotExist(Stock stock, UUID productId) {
        boolean exists = stock.getItems().stream()
                .anyMatch(item ->
                        item.getProduct().getId().equals(productId)
                );

        if (exists) {
            throw new ValidationException("Duplicate product is not allowed");
        }
    }

    private void updateItem(Stock stock, UUID itemId, UpdateStockItemRequest request) {
        StockItem item = getItem(stock, itemId);
        if (item.getProduct() != null && item.getProduct().isNotActive()) {
            throw new ValidationException("Cannot update stock for discontinued product: " + item.getProduct().getId());
        }
        int quantityChange = request.quantity() - item.getQuantity();
        int updatedRemaining = item.getRemaining() + quantityChange;

        if (updatedRemaining < 0) {
            throw new IllegalArgumentException("Quantity cannot be less than consumed stock");
        }

        item.setQuantity(request.quantity());
        item.setPurchasePrice(request.purchasePrice());
        item.setRemaining(updatedRemaining);

        productService.increaseQuantity(item.getProduct(), quantityChange);
    }

    private StockItem getItem(Stock stock, UUID itemId) {
        return stock.getItems().stream()
                .filter(item ->
                        item.getId().equals(itemId)
                )
                .findFirst()
                .orElseThrow(() -> new EntityNotFoundException(messageService.get("error.entity.not.found", "StockItem", itemId)));
    }
}
