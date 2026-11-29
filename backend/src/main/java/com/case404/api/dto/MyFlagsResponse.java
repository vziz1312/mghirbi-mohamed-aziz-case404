package com.case404.api.dto;

import java.util.List;

import com.case404.api.model.ContradictionFlag;
import com.fasterxml.jackson.annotation.JsonInclude;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * The CORRECT flags of the logged-in player on one case, plus the wrong flags left.
 * Wrong flags are never listed, and there is no explanation: the player only gets back
 * the pairs they already found.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record MyFlagsResponse(
        @Schema(description = "Contradictions this player found, oldest first")
        List<FoundPair> found,
        @Schema(description = "Wrong flags the player can still make on this case")
        int wrongFlagsLeft) {

    /** One contradiction found: the ids of the statement and of the evidence item. */
    public record FoundPair(Long statementId, Long evidenceId) {

        public static FoundPair from(ContradictionFlag flag) {
            return new FoundPair(flag.getStatement().getId(), flag.getEvidence().getId());
        }
    }
}
