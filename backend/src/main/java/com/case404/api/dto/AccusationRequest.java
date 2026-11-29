package com.case404.api.dto;

import java.util.Set;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

/** What the player sends to accuse someone: the suspect and the evidence that proves it. */
public record AccusationRequest(
        @Schema(description = "Id of the accused suspect", example = "3")
        @NotNull(message = "A suspect is required")
        Long suspectId,

        @Schema(description = "Ids of the evidence cited. Must match the key evidence exactly.", example = "[1, 4]")
        @NotEmpty(message = "Cite at least one piece of evidence")
        Set<Long> evidenceIds) {
}
