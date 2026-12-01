package com.case404.api.dto;

import java.time.Instant;

import com.case404.api.model.AppUser;
import com.case404.api.model.Role;

import io.swagger.v3.oas.annotations.media.Schema;

/** What the API shows of a user. There is deliberately no password or hash field. */
public record UserResponse(
        Long id,
        String username,
        @Schema(description = "Optional name shown instead of the username (null = none)", nullable = true)
        String displayName,
        @Schema(description = "Key of the chosen preset glyph (null = show the initial)", nullable = true)
        String avatar,
        String email,
        Role role,
        Instant createdAt) {

    public static UserResponse from(AppUser user) {
        return new UserResponse(user.getId(), user.getUsername(), user.getDisplayName(), user.getAvatar(),
                user.getEmail(), user.getRole(), user.getCreatedAt());
    }
}
