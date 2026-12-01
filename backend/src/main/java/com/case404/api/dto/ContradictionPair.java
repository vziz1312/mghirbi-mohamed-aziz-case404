package com.case404.api.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;

/**
 * One contradiction: this evidence item contradicts this sentence of a suspect's testimony.
 * Used in both directions (request and response). There is deliberately no explanation field:
 * the stored explanation never leaves the server.
 */
public record ContradictionPair(
        @Schema(description = "Id of the statement (one sentence of a suspect's testimony). Must belong to this case",
                example = "31")
        @NotNull
        Long statementId,

        @Schema(description = "Id of the evidence item that contradicts it. Must belong to this case", example = "12")
        @NotNull
        Long evidenceId
) {
}
