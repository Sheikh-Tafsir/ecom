package com.example.ecom.user.user.controller;

import com.example.ecom.common.dto.CustomUserDetails;
import com.example.ecom.common.enums.UserStatus;
import com.example.ecom.user.user.dto.UpdateUserRequest;
import com.example.ecom.user.user.dto.UserResponse;
import com.example.ecom.user.user.dto.UserSearchResponse;
import com.example.ecom.user.user.service.UserService;
import com.example.ecom.common.dto.ApiResponse;
import com.example.ecom.common.service.MessageService;
import com.example.ecom.common.utils.ResponseUtils;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    private final MessageService messageService;

    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @GetMapping
    public ResponseEntity<ApiResponse<Page<UserResponse>>> findAll(Pageable pageable,
                                                           @RequestParam(required = false) String name,
                                                           @RequestParam(required = false) String role,
                                                           @RequestParam(required = false) UserStatus status) {

        log.debug("role: {}, status: {}", role, status);
        Page<UserResponse> users = userService.findAll(pageable, name, role, status);
        return ResponseUtils.ok(users, messageService.get("successfully.found", "User List"));
    }

    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @GetMapping("/search")
    public ResponseEntity<ApiResponse<List<UserSearchResponse>>> searchByName(@RequestParam(required = false) String name,
                                                                              @AuthenticationPrincipal CustomUserDetails userDetails) {

        List<UserSearchResponse> users = userService.findAllByName(name, userDetails);
        return ResponseUtils.ok(users, messageService.get("successfully.found", "User search List"));
    }

    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).DELIVERY_MAN_ACCESS.getValue())")
    @GetMapping("/staff/admins")
    public ResponseEntity<ApiResponse<List<UserSearchResponse>>> findActiveAdmins() {
        return ResponseUtils.ok(userService.findActiveAdmins(), messageService.get("successfully.found", "Admin List"));
    }

    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).DELIVERY_MAN_ACCESS.getValue())")
    @GetMapping("/staff/delivery-men")
    public ResponseEntity<ApiResponse<List<UserSearchResponse>>> findActiveDeliveryMen() {
        return ResponseUtils.ok(
                userService.findActiveDeliveryMen(),
                messageService.get("successfully.found", "Delivery Personnel List")
        );
    }

    @PreAuthorize("hasAnyAuthority(T(com.example.ecom.common.enums.Permission).ADMIN_ACCESS.getValue()," +
            "T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<UserResponse>> findById(@PathVariable UUID id) {
        UserResponse user = userService.findById(id);
        return ResponseUtils.ok(user, messageService.get("successfully.found", "User"));
    }


    @PreAuthorize("hasAuthority(T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @PutMapping(value = "/{id}")
    public ResponseEntity<ApiResponse<Void>> update(@PathVariable UUID id,
                                                    @Valid @RequestBody UpdateUserRequest request) {

        userService.update(id, request);
        return ResponseUtils.ok(messageService.get("successfully.updated", "User"));
    }

    @PreAuthorize("hasAuthority(T(com.example.ecom.common.enums.Permission).SUPER_ADMIN_ACCESS.getValue())")
    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        userService.banned(id);
        return ResponseUtils.ok(messageService.get("successfully.deleted", "User"));
    }
}
