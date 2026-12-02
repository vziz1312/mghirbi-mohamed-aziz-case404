package com.case404.api.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.lang.reflect.RecordComponent;
import java.util.Arrays;
import java.util.Set;
import java.util.stream.Collectors;

import org.junit.jupiter.api.Test;

/**
 * The public responses carry exactly these fields. A new field (for example a hidden one such as
 * keyEvidence or explanation) makes this test fail, so adding it is always a conscious decision.
 * Sets are compared, so reordering the fields does not break the tests.
 */
class PublicResponsesFieldsTest {

    private Set<String> fields(Class<? extends Record> type) {
        return Arrays.stream(type.getRecordComponents())
                .map(RecordComponent::getName)
                .collect(Collectors.toSet());
    }

    @Test
    void caseResponse_hasExactlyTheseFields() {
        assertEquals(Set.of("id", "code", "title", "category", "difficulty", "status", "location",
                "incidentDate", "victimName", "description", "suspectCount", "evidenceCount",
                "authorUsername", "playable", "hintCount"), fields(CaseResponse.class));
    }

    @Test
    void suspectResponse_hasExactlyTheseFields() {
        assertEquals(Set.of("id", "caseId", "name", "role", "age", "connection", "description",
                "statement", "statements"), fields(SuspectResponse.class));
    }

    @Test
    void statementResponse_hasExactlyTheseFields() {
        assertEquals(Set.of("id", "position", "text"), fields(StatementResponse.class));
    }

    @Test
    void evidenceResponse_hasExactlyTheseFields() {
        assertEquals(Set.of("id", "caseId", "code", "name", "description", "forensicFindings",
                "type", "content", "redHerring"), fields(EvidenceResponse.class));
    }
}
