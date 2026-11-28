package com.case404.api.dto;

import java.time.Instant;

import com.case404.api.model.AppUser;
import com.case404.api.model.Role;

/** What the API shows of a user. There is deliberately no password or hash field. */
public record UserResponse(Long id, String username, String email, Role role, Instant createdAt) {

    public static UserResponse from(AppUser user) {
        return new UserResponse(user.getId(), user.getUsername(), user.getEmail(),
                user.getRole(), user.getCreatedAt());
    }
}
