package com.case404.api.dto;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Body sent by the author to replace all the contradictions of a case. An empty list clears them.
 * Bean Validation only checks the shape; that the ids belong to THIS case, and that no pair is
 * listed twice, is checked in ContradictionService.
 */
public record ContradictionsRequest(
        @Schema(description = "The full list of pairs. It replaces the saved list; an empty list removes every pair")
        @NotNull
        @Size(max = 100, message = "At most 100 contradictions per case")
        List<@NotNull @Valid ContradictionPair> contradictions
) {
}
