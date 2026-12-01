package com.case404.api.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import com.case404.api.model.Difficulty;
import com.fasterxml.jackson.annotation.JsonInclude;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * The account page of the logged-in user. It only holds public facts about the user's own
 * results: no email, no solution, no explanation, no data of any other user.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ProfileResponse(
        String username,
        @Schema(description = "Optional name shown instead of the username (left out when none)")
        String displayName,
        @Schema(description = "Key of the chosen preset glyph (left out when none: show the initial)")
        String avatar,
        @Schema(description = "Sum of the points of every solved case (all time)")
        int totalPoints,
        @Schema(description = "Cases solved by this user (all time)")
        int solvedCount,
        @Schema(description = "Cases written by this user")
        int createdCount,
        @Schema(description = "Solved cases, most recent first")
        List<SolvedCase> solved,
        @Schema(description = "Cases solved per UTC day over the last 365 days, oldest first. Days with 0 are omitted.")
        List<ActivityDay> activity) {

    /** One case the user solved, with the points of that solve. */
    public record SolvedCase(
            Long caseId,
            String title,
            Difficulty difficulty,
            int pointsEarned,
            @Schema(description = "When the case was solved (UTC instant)")
            Instant solvedAt) {
    }

    /** One square of the heatmap: how many cases were solved on this UTC day. */
    public record ActivityDay(
            @Schema(description = "UTC day, yyyy-MM-dd", example = "2026-11-12")
            LocalDate date,
            @Schema(description = "Cases solved that day", example = "3")
            int count) {
    }
}
