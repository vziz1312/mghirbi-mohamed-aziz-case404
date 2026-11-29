package com.case404.api.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Result of a flag. Only two fields exist, for a right and for a wrong flag alike:
 * the explanation and the real pair are not part of this type, so they cannot leak.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record FlagResponse(
        boolean correct,
        @Schema(description = "Wrong flags the player can still make on this case")
        int wrongFlagsLeft) {
}
