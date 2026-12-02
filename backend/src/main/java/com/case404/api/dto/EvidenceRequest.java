package com.case404.api.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Body sent by the client to create or update an evidence item. */
public record EvidenceRequest(
        @Schema(description = "Id of the case this evidence belongs to", example = "1")
        @NotNull
        Long caseId,

        @Schema(description = "Exhibit tag: letter E followed by 2 digits", example = "E01")
        @NotBlank @Pattern(regexp = "E\\d{2}", message = "must look like E01")
        String code,

        @Schema(example = "Vintage Camera")
        @NotBlank @Size(max = 120)
        String name,

        @Size(max = 4000)
        String description,

        @Schema(description = "Result of the forensic examination")
        @Size(max = 4000)
        String forensicFindings,

        // Boolean, not boolean: a client that does not send the field must not reset it
        @Schema(description = "True when the item is a false lead. Optional: when omitted, a new item "
                + "gets false and an updated item keeps its current value", nullable = true)
        Boolean redHerring
) {
}
