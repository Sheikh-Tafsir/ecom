package com.example.ecom.user.user.service;

import com.example.ecom.auth.service.AuthTokenService;
import com.example.ecom.common.dto.CustomUserDetails;
import com.example.ecom.common.enums.Permission;
import com.example.ecom.user.user.model.Role;
import com.example.ecom.common.utils.CacheConstants;
import com.example.ecom.user.role.service.RoleService;
import com.example.ecom.user.user.dto.InternalUserAccessResponse;
import com.example.ecom.user.user.dto.UpdateUserRequest;
import com.example.ecom.user.user.dto.UserResponse;
import com.example.ecom.user.user.dto.UserSearchResponse;
import com.example.ecom.user.user.repository.UserRepository;
import com.example.ecom.common.enums.UserStatus;
import com.example.ecom.user.user.model.User;
import com.example.ecom.common.service.MessageService;
import jakarta.persistence.EntityNotFoundException;
import jakarta.validation.ValidationException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.lang.Nullable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import static com.example.ecom.common.enums.UserStatus.BANNED;
import static com.example.ecom.common.enums.UserStatus.DELETED;
import static com.example.ecom.common.utils.Utils.getValidPageable;
import static com.example.ecom.common.utils.Utils.isEmpty;

@Slf4j
@Service
public class UserService {

    private final UserRepository userRepository;

    private final RoleService roleService;

    private final MessageService messageService;

    private final AuthTokenService authTokenService;

    private final UserEventPublisher userEventPublisher;

    public UserService(UserRepository userRepository, RoleService roleService,
                       MessageService messageService, AuthTokenService authTokenService,
                       @Nullable UserEventPublisher userEventPublisher) {
        
        this.userRepository = userRepository;
        this.roleService = roleService;
        this.messageService = messageService;
        this.authTokenService = authTokenService;
        this.userEventPublisher = userEventPublisher;
    }

    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    public Page<UserResponse> findAll(Pageable pageable, String name, String role, UserStatus status) {
        return userRepository.findByRoleAndStatus(name, roleService.findByName(role), status, getValidPageable(pageable)).map(UserResponse::new);
    }

    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    public List<UserSearchResponse> findAllByName(String name, CustomUserDetails userDetails) {
        return userRepository.findAllByNameAndStatus(name, UserStatus.ACTIVE, userDetails.getId(), getValidPageable(Pageable.unpaged()))
                .stream()
                .map(UserSearchResponse::new)
                .toList();
    }

    public List<UserSearchResponse> findAllByIds(List<UUID> ids) {
        if (isEmpty(ids)) {
            return List.of();
        }
        return userRepository.findAllById(ids)
                .stream()
                .map(UserSearchResponse::new)
                .toList();
    }

    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).DELIVERY_MAN_ACCESS.getValue())")
    @Transactional(readOnly = true)
    public List<UserSearchResponse> findActiveAdmins() {
        return userRepository.findActiveUsersWithPermissions(
                        Set.of(Permission.ADMIN_ACCESS, Permission.SUPER_ADMIN_ACCESS))
                .stream()
                .map(UserSearchResponse::new)
                .toList();
    }

    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).DELIVERY_MAN_ACCESS.getValue())")
    @Transactional(readOnly = true)
    public List<UserSearchResponse> findActiveDeliveryMen() {
        return userRepository.findActiveUsersWithPermissions(Set.of(Permission.DELIVERY_MAN_ACCESS))
                .stream()
                .map(UserSearchResponse::new)
                .toList();
    }

    @Transactional(readOnly = true)
    public InternalUserAccessResponse findUserAccessById(UUID id) {
        User user = findByIdHelper(id);
        return new InternalUserAccessResponse(
                user.getId(),
                user.getName(),
                user.getImage(),
                user.isEnabled(),
                user.getPermissionValues()
        );
    }


    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @Cacheable(value = CacheConstants.CACHE_USER, key = "#id", sync = true)
    public UserResponse findById(UUID id) {
        return new UserResponse(findByIdHelper(id));
    }

    @PreAuthorize("hasAuthority(T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @org.springframework.cache.annotation.Caching(evict = {
            @CacheEvict(value = CacheConstants.CACHE_USER, key = "#id"),
            @CacheEvict(value = CacheConstants.CACHE_PROFILE, key = "#id")
    })
    @Transactional
    public void update(UUID id, UpdateUserRequest request) {
        User user = findByIdHelper(id);
        UUID currentUserId = getCurrentUserId();

        if (user.getStatus() == DELETED) {
            throw new ValidationException("Deleted users cannot be modified");
        }

        boolean targetIsSuperAdmin = user.getPermissionValues().contains(Permission.SUPER_ADMIN_ACCESS.getValue());

        if (request.roles() != null && !request.roles().isEmpty()) {
            Set<Role> roles = request.roles().stream()
                    .map(roleName -> {
                        Role role = roleService.findByName(roleName);
                        if (role == null) {
                            throw new ValidationException("Role not found: " + roleName);
                        }
                        return role;
                    })
                    .collect(Collectors.toSet());

            if (targetIsSuperAdmin) {
                boolean retainsSuperAdmin = roles.stream()
                        .anyMatch(r -> r.getPermissions() != null && r.getPermissions().contains(Permission.SUPER_ADMIN_ACCESS));
                if (!retainsSuperAdmin) {
                    throw new ValidationException(id.equals(currentUserId)
                            ? "You cannot remove SUPER_ADMIN_ACCESS from your own account"
                            : "SUPER_ADMIN_ACCESS cannot be removed from a Super Admin account");
                }
            }

            user.setRoles(roles);
            authTokenService.revokeAllForUser(id);
        }

        if (request.status() != null) {
            UserStatus newStatus = UserStatus.fromValue(request.status());
            if (id.equals(currentUserId) && newStatus != UserStatus.ACTIVE) {
                throw new ValidationException("You cannot deactivate or suspend your own account");
            }
            if (targetIsSuperAdmin && newStatus != UserStatus.ACTIVE) {
                throw new ValidationException("Super Admin accounts cannot be deactivated or banned");
            }
            if (!user.getStatus().canTransitionTo(newStatus)) {
                throw new ValidationException("Cannot change user status from " + user.getStatus().getValue() + " to " + newStatus.getValue());
            }
            user.setStatus(newStatus);
            user.setDeleted(newStatus == DELETED || newStatus == BANNED);
            if (newStatus != UserStatus.ACTIVE) {
                authTokenService.revokeAllForUser(id);
            }
        }

        userRepository.save(user);
        publishUserChanged(id);
    }

    @PreAuthorize("hasAuthority(T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @org.springframework.cache.annotation.Caching(evict = {
            @CacheEvict(value = CacheConstants.CACHE_USER, key = "#id"),
            @CacheEvict(value = CacheConstants.CACHE_PROFILE, key = "#id")
    })
    @Transactional
    public void delete(UUID id) {
        if (id.equals(getCurrentUserId())) {
            throw new ValidationException("You cannot delete your own account");
        }
        User target = findByIdHelper(id);
        if (target.getPermissionValues().contains(Permission.SUPER_ADMIN_ACCESS.getValue())) {
            throw new ValidationException("Super Admin accounts cannot be deleted");
        }
        if (target.getStatus() == DELETED) {
            throw new ValidationException("User is already deleted");
        }
        delete(target, DELETED);
        publishUserChanged(id);
    }

    @PreAuthorize("hasAuthority(T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @org.springframework.cache.annotation.Caching(evict = {
            @CacheEvict(value = CacheConstants.CACHE_USER, key = "#id"),
            @CacheEvict(value = CacheConstants.CACHE_PROFILE, key = "#id")
    })
    @Transactional
    public void banned(UUID id) {
        if (id.equals(getCurrentUserId())) {
            throw new ValidationException("You cannot ban your own account");
        }
        User target = findByIdHelper(id);
        if (target.getPermissionValues().contains(Permission.SUPER_ADMIN_ACCESS.getValue())) {
            throw new ValidationException("Super Admin accounts cannot be banned");
        }
        if (target.getStatus() == DELETED) {
            throw new ValidationException("Deleted users cannot be banned");
        }
        if (target.getStatus() == BANNED) {
            throw new ValidationException("User is already banned");
        }
        delete(target, BANNED);
        publishUserChanged(id);
    }

    private UUID getCurrentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof CustomUserDetails details) {
            return details.getId();
        }
        return null;
    }

    private void publishUserChanged(UUID id) {
        if (userEventPublisher == null) {
            log.info("UserEventPublisher is null. Skipping user change event for: {}", id);
            return;
        }

        try {
            userEventPublisher.publishUserChanged(id);
        } catch (Exception e) {
            log.warn("Failed to publish user change event for {}: {}", id, e.getMessage());
        }
    }

    // -- helpers --

    public List<User> findAllAdmins() {
        return userRepository.findActiveUsersWithPermissions(Set.of(Permission.ADMIN_ACCESS, Permission.SUPER_ADMIN_ACCESS));
    }

    public User findByIdHelper(UUID id) {
        return userRepository.findById(id).
                orElseThrow(() -> new EntityNotFoundException(messageService.get("error.entity.not.found", "User", id)));
    }

    public void delete(User user, UserStatus status) {
        user.setStatus(status);
        user.setDeleted(true);
        if (user.getId() != null) {
            authTokenService.revokeAllForUser(user.getId());
        }
        userRepository.save(user);
    }

    @Transactional
    public void deleteNotVerifiedUsers() {
        java.time.Instant cutoff = java.time.Instant.now().minus(24, java.time.temporal.ChronoUnit.HOURS);
        int deletedCount = userRepository.deleteNotVerifiedBefore(UserStatus.NOT_VERIFIED, cutoff);

        log.info("Deleted {} not verified users", deletedCount);
    }
}
