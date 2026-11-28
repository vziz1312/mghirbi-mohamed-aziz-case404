package com.case404.api.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Body sent by the client to create or update a suspect. */
public record SuspectRequest(
        @Schema(description = "Id of the case this suspect belongs to", example = "1")
        @NotNull
        Long caseId,

        @Schema(example = "Elena Vale")
        @NotBlank @Size(max = 100)
        String name,

        @Schema(example = "Personal Assistant")
        @NotBlank @Size(max = 100)
        String role,

        @Min(0) @Max(120)
        Integer age,

        @Schema(description = "Link between the suspect and the victim")
        @Size(max = 300)
        String connection,

        @Size(max = 4000)
        String description,

        @Schema(description = "What the suspect declared during questioning")
        @Size(max = 4000)
        String statement
) {
}
