package com.case404.api.dto;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * The author's own view of the contradictions of a case, sorted by statement then evidence.
 * Only the author or an ADMIN can receive it (ContradictionService checks that first), so it must
 * never be used by a public endpoint. It carries ids only: no explanation, no text.
 */
public record ContradictionsResponse(
        @Schema(description = "The saved pairs, empty while none is defined")
        List<ContradictionPair> contradictions
) {
}
