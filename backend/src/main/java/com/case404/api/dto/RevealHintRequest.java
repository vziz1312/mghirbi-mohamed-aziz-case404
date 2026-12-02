package com.case404.api.dto;

import com.case404.api.model.CaseFile;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/** Which hint the player wants. Sending the number is what makes a repeated call harmless. */
public record RevealHintRequest(
        @Schema(description = "Number of the hint, starting at 1: the next one, or one already revealed",
                example = "1")
        @NotNull @Min(1) @Max(CaseFile.MAX_HINTS)
        Integer index
) {
}
