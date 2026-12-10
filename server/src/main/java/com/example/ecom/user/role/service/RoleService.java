package com.example.ecom.user.role.service;

import com.example.ecom.auth.service.AuthTokenService;
import com.example.ecom.common.enums.Permission;
import com.example.ecom.user.user.model.Role;
import com.example.ecom.user.role.dto.RoleResponse;
import com.example.ecom.user.role.repository.RoleRepository;
import com.example.ecom.user.user.repository.UserRepository;
import com.example.ecom.user.user.service.UserEventPublisher;
import jakarta.persistence.EntityNotFoundException;
import jakarta.validation.ValidationException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.cache.annotation.Caching;
import org.springframework.lang.Nullable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import static com.example.ecom.common.utils.CacheConstants.CACHE_ROLE;
import static com.example.ecom.common.utils.CacheConstants.CACHE_ROLES;
import static org.springframework.util.StringUtils.hasText;

@Slf4j
@Service
public class RoleService {

    public static final UUID SUPER_ADMIN_ROLE_ID = UUID.fromString("00000000-0000-0000-0000-000000000001");
    public static final UUID ADMIN_ROLE_ID = UUID.fromString("00000000-0000-0000-0000-000000000002");
    public static final UUID DELIVERY_MAN_ROLE_ID = UUID.fromString("00000000-0000-0000-0000-000000000003");
    public static final UUID USER_ROLE_ID = UUID.fromString("00000000-0000-0000-0000-000000000004");

    public static final Set<UUID> SYSTEM_ROLE_IDS = Set.of(
            SUPER_ADMIN_ROLE_ID,
            ADMIN_ROLE_ID,
            DELIVERY_MAN_ROLE_ID,
            USER_ROLE_ID
    );

    private final RoleRepository roleRepository;

    private final UserRepository userRepository;

    private final AuthTokenService authTokenService;

    private final UserEventPublisher userEventPublisher;

    @Autowired
    public RoleService(RoleRepository roleRepository,
                       @Nullable UserRepository userRepository,
                       @Nullable AuthTokenService authTokenService,
                       @Nullable UserEventPublisher userEventPublisher) {
        this.roleRepository = roleRepository;
        this.userRepository = userRepository;
        this.authTokenService = authTokenService;
        this.userEventPublisher = userEventPublisher;
    }

    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    public Permission[] findAllPermissions() {
        return Permission.values();
    }

    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @Transactional(readOnly = true)
    @Cacheable(value = CACHE_ROLES, sync = true)
    public List<RoleResponse> findAll() {
        return roleRepository.findAll()
                .stream()
                .map(RoleResponse::new)
                .collect(Collectors.toCollection(ArrayList::new));
    }

    @PreAuthorize("hasAuthority(T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @Transactional(readOnly = true)
    @Cacheable(value = CACHE_ROLE, key = "#id", sync = true)
    public RoleResponse findById(UUID id) {
        Role role = roleRepository.findDetailsById(id)
                .orElseThrow(() -> new EntityNotFoundException("Role not found with id: " + id));
        return new RoleResponse(role);
    }

    @PreAuthorize("hasAuthority(T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @Transactional
    @CacheEvict(value = CACHE_ROLES, allEntries = true)
    public UUID create(String name, Set<Permission> permissions) {
        if (findByName(name) != null) {
            throw new ValidationException("Role with same name already exists");
        }

        Role role = new Role();
        role.setName(name);
        role.setPermissions(permissions);
        roleRepository.save(role);

        return role.getId();
    }

    @PreAuthorize("hasAuthority(T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @Transactional
    @Caching(evict = {
            @CacheEvict(value = CACHE_ROLE, key = "#id"),
            @CacheEvict(value = CACHE_ROLES, allEntries = true)
    })
    public RoleResponse update(UUID id, String name, Set<Permission> permissions) {
        Role role = findByIdHelper(id);

        if (SYSTEM_ROLE_IDS.contains(id) && !role.getName().equals(name)) {
            throw new ValidationException("Built-in system role names cannot be changed");
        }
        if (SUPER_ADMIN_ROLE_ID.equals(id) && (permissions == null || !permissions.contains(Permission.SUPER_ADMIN_ACCESS))) {
            throw new ValidationException("Super Admin role must retain SUPER_ADMIN_ACCESS");
        }

        Role roleWithSameName = findByName(name);
        if (roleWithSameName != null && !roleWithSameName.getId().equals(id)) {
            throw new ValidationException("Role with same name already exists");
        }

        role.setName(name);
        role.setPermissions(permissions);
        Role saved = roleRepository.save(role);

        revokeSessionsForRoleUsers(id);

        return new RoleResponse(saved);
    }

    @PreAuthorize("hasAuthority(T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @Transactional
    @Caching(evict = {
            @CacheEvict(value = CACHE_ROLE, key = "#id"),
            @CacheEvict(value = CACHE_ROLES, allEntries = true)
    })
    public void delete(UUID id) {
        if (SYSTEM_ROLE_IDS.contains(id)) {
            throw new ValidationException("Built-in system roles cannot be deleted");
        }
        Role role = findByIdHelper(id);
        revokeSessionsForRoleUsers(id);
        roleRepository.delete(role);
    }

    private void revokeSessionsForRoleUsers(UUID roleId) {
        if (userRepository == null) {
            return;
        }
        List<UUID> userIds = userRepository.findUserIdsByRoleId(roleId);
        if (userIds == null || userIds.isEmpty()) {
            return;
        }
        for (UUID userId : userIds) {
            if (authTokenService != null) {
                authTokenService.revokeAllForUser(userId);
            }
            if (userEventPublisher != null) {
                try {
                    userEventPublisher.publishUserChanged(userId);
                } catch (Exception e) {
                    log.warn("Failed to publish user change event for {} during role update: {}", userId, e.getMessage());
                }
            }
        }
    }

    public Role findByIdHelper(UUID id) {
        return roleRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Role not found with id: " + id));
    }

    public Role findByName(String name) {
        if (!hasText(name)) {
            return null;
        }

        return roleRepository.findByName(name).orElse(null);
    }
}
