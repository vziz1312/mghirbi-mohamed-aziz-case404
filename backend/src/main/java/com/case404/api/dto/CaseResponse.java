package com.case404.api.dto;

import com.case404.api.model.CaseFile;
import com.case404.api.model.CaseStatus;
import com.case404.api.model.Difficulty;
import io.swagger.v3.oas.annotations.media.Schema;

import java.time.LocalDate;

/** What the API returns for a case. */
public record CaseResponse(
        Long id,
        String code,
        String title,
        String category,
        Difficulty difficulty,
        CaseStatus status,
        String location,
        LocalDate incidentDate,
        String victimName,
        String description,
        int suspectCount,
        int evidenceCount,
        String authorUsername,
        @Schema(description = "True when players can accuse: the case has a solution, at least 2 suspects "
                + "and at least 2 evidence items. Says nothing about the solution itself")
        boolean playable,
        @Schema(description = "How many hints the case has. The texts are never in this response")
        int hintCount
) {
    /**
     * @param playable  computed by the service with PlayableRule (it needs the hidden solution table,
     *                  which this DTO must never read)
     * @param hintCount counted by the service in the database: this DTO never reads c.getHints(),
     *                  which would run one query per case in the list
     */
    public static CaseResponse from(CaseFile c, boolean playable, int hintCount) {
        return new CaseResponse(
                c.getId(), c.getCode(), c.getTitle(), c.getCategory(),
                c.getDifficulty(), c.getStatus(), c.getLocation(),
                c.getIncidentDate(), c.getVictimName(), c.getDescription(),
                c.getSuspects().size(), c.getEvidence().size(),
                // only the username leaves the API, never the user entity, email or hash
                c.getAuthor() == null ? null : c.getAuthor().getUsername(),
                playable,
                hintCount);
    }
}
