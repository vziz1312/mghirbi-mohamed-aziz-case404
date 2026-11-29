package com.case404.api.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;

/** What the player sends to flag a contradiction: one statement and one evidence item. */
public record FlagRequest(
        @Schema(description = "Id of the flagged statement (one sentence of a suspect)", example = "7")
        @NotNull(message = "A statement is required")
        Long statementId,

        @Schema(description = "Id of the evidence item that contradicts it", example = "4")
        @NotNull(message = "An evidence item is required")
        Long evidenceId) {
}
