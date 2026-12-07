package com.example.ecom.user.user.dto;

import java.util.Set;
import java.util.UUID;

public record InternalUserAccessResponse(
        UUID id,
        String name,
        String image,
        boolean active,
        Set<String> permissions
) {
}
