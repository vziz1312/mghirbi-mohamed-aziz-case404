package com.case404.api.dto;

import java.util.Set;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Body sent by the author to define (or replace) the solution of a case.
 * Bean Validation only checks the shape here; that the ids belong to THIS case is checked
 * in SolutionService, because it needs the database.
 */
public record SolutionRequest(
        @Schema(description = "Id of the suspect who did it. Must be a suspect of this case", example = "4")
        @NotNull
        Long culpritSuspectId,

        @Schema(description = "Ids of the evidence that proves the culprit's guilt (at least one). "
                + "Every id must belong to this case", example = "[12, 14]")
        @NotEmpty(message = "Choose at least one key evidence item")
        Set<@NotNull Long> keyEvidenceIds,

        @Schema(description = "Why the culprit did it. Shown to a player only after a correct accusation",
                example = "Her key tag opened the studio door at 22:40, after she said she had left.")
        @NotBlank @Size(max = 4000)
        String explanation
) {
}
