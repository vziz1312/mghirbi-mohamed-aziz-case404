package com.case404.api.dto;

import com.case404.api.model.Suspect;

public record SuspectResponse(
        Long id,
        Long caseId,
        String name,
        String role,
        Integer age,
        String connection,
        String description,
        String statement
) {
    public static SuspectResponse from(Suspect s) {
        return new SuspectResponse(
                s.getId(), s.getCaseFile().getId(), s.getName(), s.getRole(),
                s.getAge(), s.getConnection(), s.getDescription(), s.getStatement());
    }
}
