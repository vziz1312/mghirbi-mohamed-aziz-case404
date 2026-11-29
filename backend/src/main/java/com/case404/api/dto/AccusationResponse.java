package com.case404.api.dto;

import java.util.Set;

import com.fasterxml.jackson.annotation.JsonInclude;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Result of an accusation. NON_NULL drops empty fields from the JSON, so a wrong answer
 * contains only "correct" and "attemptsLeft": the explanation is not even a key in it.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record AccusationResponse(
        boolean correct,
        @Schema(description = "Attempts remaining after this one")
        int attemptsLeft,
        @Schema(description = "Only present when correct")
        Integer pointsEarned,
        @Schema(description = "Only present when correct")
        Integer attemptsUsed,
        @Schema(description = "Only present when correct")
        String explanation,
        @Schema(description = "Only present when correct")
        Set<Long> keyEvidenceIds) {

    /** A wrong answer: nothing says which part was wrong. */
    public static AccusationResponse wrong(int attemptsLeft) {
        return new AccusationResponse(false, attemptsLeft, null, null, null, null);
    }

    public static AccusationResponse right(int attemptsLeft, int pointsEarned, int attemptsUsed,
                                           String explanation, Set<Long> keyEvidenceIds) {
        return new AccusationResponse(true, attemptsLeft, pointsEarned, attemptsUsed, explanation, keyEvidenceIds);
    }
}
