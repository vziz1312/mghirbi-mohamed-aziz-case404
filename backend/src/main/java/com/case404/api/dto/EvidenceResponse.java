package com.case404.api.dto;

import com.case404.api.model.Evidence;

public record EvidenceResponse(
        Long id,
        Long caseId,
        String code,
        String name,
        String description,
        String forensicFindings
) {
    public static EvidenceResponse from(Evidence e) {
        return new EvidenceResponse(
                e.getId(), e.getCaseFile().getId(), e.getCode(), e.getName(),
                e.getDescription(), e.getForensicFindings());
    }
}
