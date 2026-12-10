package com.example.ecom.product.category.service;

import com.example.ecom.product.category.model.Category;
import com.example.ecom.common.service.MessageService;
import com.example.ecom.product.category.dto.CategorySaveRequest;
import com.example.ecom.product.category.repository.CategoryRepository;
import jakarta.persistence.EntityNotFoundException;
import jakarta.validation.ValidationException;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.cache.annotation.Caching;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

import static com.example.ecom.common.utils.CacheConstants.CACHE_ASSISTANT_CATALOG;
import static com.example.ecom.common.utils.CacheConstants.CACHE_CATEGORIES;
import static com.example.ecom.common.utils.CacheConstants.CACHE_PRODUCTS;
import static com.example.ecom.common.utils.CacheConstants.CACHE_PRODUCTS_EDIT;

@Service
@RequiredArgsConstructor
public class CategoryService {

    private final CategoryRepository categoryRepository;

    private final MessageService messageService;

    @Cacheable(value = CACHE_CATEGORIES, sync = true)
    public List<Category> findAll() {
        return categoryRepository.findAll();
    }

    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @CacheEvict(value = CACHE_CATEGORIES, allEntries = true)
    @Transactional
    public UUID create(CategorySaveRequest request) {
        checkNameExists(request.name(), null);
        Category category = new Category();
        category.setName(request.name());
        categoryRepository.save(category);

        return category.getId();
    }

    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @Caching(evict = {
            @CacheEvict(value = CACHE_CATEGORIES, allEntries = true),
            @CacheEvict(value = CACHE_PRODUCTS, allEntries = true),
            @CacheEvict(value = CACHE_PRODUCTS_EDIT, allEntries = true),
            @CacheEvict(value = CACHE_ASSISTANT_CATALOG, allEntries = true)
    })
    @Transactional
    public void update(UUID id, CategorySaveRequest request) {
        Category category = findByIdHelper(id);

        checkNameExists(request.name(), id);
        category.setName(request.name());

        categoryRepository.save(category);
    }

    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @Caching(evict = {
            @CacheEvict(value = CACHE_CATEGORIES, allEntries = true),
            @CacheEvict(value = CACHE_PRODUCTS, allEntries = true),
            @CacheEvict(value = CACHE_PRODUCTS_EDIT, allEntries = true),
            @CacheEvict(value = CACHE_ASSISTANT_CATALOG, allEntries = true)
    })
    @Transactional
    public void delete(UUID id) {
        Category category = findByIdHelper(id);
        categoryRepository.delete(category);
    }

    private void checkNameExists(String name, UUID currentId) {
        Category category = categoryRepository.findByName(name);

        if (category != null && (currentId == null || !category.getId().equals(currentId))) {
            throw new ValidationException("Category Name already exists");
        }
    }

    private Category findByIdHelper(UUID id) {
        return categoryRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException(messageService.get("error.entity.not.found", "Category", id)));
    }
}
