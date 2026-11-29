package com.case404.api.dto;

import io.swagger.v3.oas.annotations.media.Schema;

/** Where a player stands on one case. Never contains the solution. */
public record MyStatusResponse(
        int attemptsUsed,
        int attemptsLeft,
        boolean solved,
        boolean locked,
        @Schema(description = "Points the user earned on this case. null unless the user solved it",
                nullable = true)
        Integer pointsEarned) {
}
