package com.case404.api.dto;

import java.util.List;

import com.case404.api.model.CaseFile;

import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** The whole list of hints of a case, in order. An empty list removes every hint. */
public record HintsRequest(
        @ArraySchema(arraySchema = @Schema(description = "0 to 3 hints, in the order players reveal them"),
                schema = @Schema(maxLength = CaseFile.MAX_HINT_LENGTH, example = "Look at the door log."))
        @NotNull
        @Size(max = CaseFile.MAX_HINTS, message = "at most 3 hints")
        // The annotations inside <> check every single hint
        List<@NotBlank @Size(max = CaseFile.MAX_HINT_LENGTH, message = "at most 200 characters") String> hints
) {
}
