package com.case404.api.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;

/** Body of POST /api/auth/login. */
public record LoginRequest(
        @Schema(example = "holmes")
        @NotBlank(message = "Username is required")
        String username,

        @Schema(example = "elementary-1887")
        @NotBlank(message = "Password is required")
        String password) {
}
