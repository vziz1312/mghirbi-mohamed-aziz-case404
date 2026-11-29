package com.case404.api.dto;

import java.util.Set;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * The verdict of a case the user has solved. Only built for a user with a correct attempt,
 * so it is the one place (besides the accuse answer) where the explanation can leave the server.
 */
public record MySolutionResponse(
        @Schema(description = "Points the user earned on this case")
        int pointsEarned,
        @Schema(description = "Attempts the user used, including the correct one")
        int attemptsUsed,
        @Schema(description = "Why the culprit did it, written by the case author")
        String explanation,
        @Schema(description = "Ids of the evidence that proves the case")
        Set<Long> keyEvidenceIds) {
}
