package com.case404.api.dto;

import com.case404.api.model.Evidence;
import com.case404.api.model.EvidenceType;
import com.fasterxml.jackson.annotation.JsonRawValue;
import io.swagger.v3.oas.annotations.media.Schema;

public record EvidenceResponse(
        Long id,
        Long caseId,
        String code,
        String name,
        String description,
        String forensicFindings,

        @Schema(description = "How to display the content (null for old items)")
        EvidenceType type,

        // The content is stored as JSON text. @JsonRawValue writes it as a real JSON object
        // (not as an escaped string), so the frontend can read content.rows directly.
        @JsonRawValue
        @Schema(type = "object", nullable = true,
                description = "What the player reads. TABLE/RECORD: {columns, rows}. DOCUMENT: {text}. PHOTO: {caption}")
        String content
) {
    public static EvidenceResponse from(Evidence e) {
        return new EvidenceResponse(
                e.getId(), e.getCaseFile().getId(), e.getCode(), e.getName(),
                e.getDescription(), e.getForensicFindings(), e.getType(), e.getContent());
    }
}
