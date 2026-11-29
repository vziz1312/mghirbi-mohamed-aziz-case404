package com.case404.api.dto;

import com.case404.api.model.CaseFile;
import com.case404.api.model.CaseStatus;
import com.case404.api.model.Difficulty;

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
        String authorUsername
) {
    public static CaseResponse from(CaseFile c) {
        return new CaseResponse(
                c.getId(), c.getCode(), c.getTitle(), c.getCategory(),
                c.getDifficulty(), c.getStatus(), c.getLocation(),
                c.getIncidentDate(), c.getVictimName(), c.getDescription(),
                c.getSuspects().size(), c.getEvidence().size(),
                // only the username leaves the API, never the user entity, email or hash
                c.getAuthor() == null ? null : c.getAuthor().getUsername());
    }
}
