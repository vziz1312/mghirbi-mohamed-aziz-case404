package com.case404.api.dto;

import java.time.LocalDate;

import com.case404.api.model.CaseStatus;
import com.case404.api.model.Difficulty;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Body sent by the client to create or update a case. */
public record CaseRequest(
        @Schema(description = "Case number: exactly 3 digits", example = "001")
        @NotBlank @Pattern(regexp = "\\d{3}", message = "must be exactly 3 digits")
        String code,

        @Schema(example = "The Last Photograph")
        @NotBlank @Size(max = 120)
        String title,

        @Schema(example = "Homicide")
        @NotBlank @Size(max = 60)
        String category,

        @NotNull Difficulty difficulty,

        @NotNull CaseStatus status,

        @Schema(example = "Studio A, Paris, France")
        @NotBlank @Size(max = 120)
        String location,

        @Schema(description = "Date of the incident (cannot be in the future)", example = "2026-10-30")
        @NotNull @PastOrPresent /*najmou zeda nestaamlou notFutureDate   */
        LocalDate incidentDate,

        @Schema(example = "Arthur Moreau")
        @NotBlank @Size(max = 120)
        String victimName,

        @Size(max = 4000)
        String description
) {
}
