package com.case404.api.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Set;
import java.util.TreeSet;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import com.case404.api.model.CaseFile;
import com.case404.api.model.CaseSolution;
import com.case404.api.model.Evidence;
import com.case404.api.model.Suspect;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;

/**
 * A case that HAS a saved solution: its public DTOs (case, suspects, evidence) must not carry any
 * of it. SolutionResponse is the one DTO that does, and it has exactly the keys we expect, so a new
 * field cannot slip into the author's answer (or a public one) unnoticed.
 */
class SolutionResponseLeakTest {

    /** A text that exists only inside the hidden solution, so finding it in a public JSON is a leak. */
    private static final String SECRET = "THE-SECRET-EXPLANATION";
    private static final List<String> FORBIDDEN =
            List.of("culprit", "solution", "explanation", "keyevidence", SECRET.toLowerCase());

    private final ObjectMapper mapper = JsonMapper.builder().findAndAddModules().build();

    private CaseFile caseFile;
    private CaseSolution solution;

    @BeforeEach
    void buildACaseWithAHiddenSolution() {
        caseFile = new CaseFile();
        ReflectionTestUtils.setField(caseFile, "id", 7L);
        caseFile.setCode("007");
        caseFile.setTitle("The Studio Door");

        Suspect culprit = suspect(1L, "Elena Vale");
        suspect(2L, "Victor Hale");
        evidence(10L, "E01");
        evidence(11L, "E02");

        solution = new CaseSolution();
        solution.setCaseFile(caseFile);
        solution.setCulprit(culprit);
        solution.replaceKeyEvidence(Set.of(10L, 11L));
        solution.setExplanation(SECRET);
    }

    private Suspect suspect(long id, String name) {
        Suspect s = new Suspect();
        ReflectionTestUtils.setField(s, "id", id);
        s.setCaseFile(caseFile);
        s.setName(name);
        s.setRole("Witness");
        caseFile.getSuspects().add(s);
        return s;
    }

    private void evidence(long id, String code) {
        Evidence e = new Evidence();
        ReflectionTestUtils.setField(e, "id", id);
        e.setCaseFile(caseFile);
        e.setCode(code);
        e.setName("Item " + code);
        caseFile.getEvidence().add(e);
    }

    private void assertNoForbiddenWord(String json) {
        String lower = json.toLowerCase();
        for (String word : FORBIDDEN) {
            assertFalse(lower.contains(word), "public response contains \"" + word + "\": " + json);
        }
    }

    @Test
    void publicCaseResponse_ofACaseWithASolution_hasNoSolutionData() throws Exception {
        assertNoForbiddenWord(mapper.writeValueAsString(CaseResponse.from(caseFile, true, 0)));
    }

    @Test
    void publicSuspectAndEvidenceResponses_ofACaseWithASolution_haveNoSolutionData() throws Exception {
        for (Suspect s : caseFile.getSuspects()) {
            assertNoForbiddenWord(mapper.writeValueAsString(SuspectResponse.from(s)));
        }
        for (Evidence e : caseFile.getEvidence()) {
            assertNoForbiddenWord(mapper.writeValueAsString(EvidenceResponse.from(e)));
        }
    }

    @Test
    void solutionResponse_hasExactlyTheAuthorKeys() throws Exception {
        JsonNode json = mapper.readTree(mapper.writeValueAsString(SolutionResponse.from(caseFile, solution)));
        Set<String> keys = new TreeSet<>();
        json.fieldNames().forEachRemaining(keys::add);

        assertEquals(Set.of("culpritSuspectId", "explanation", "keyEvidenceIds", "missing", "playable"), keys);
        assertEquals(SECRET, json.get("explanation").asText());
        assertEquals(1L, json.get("culpritSuspectId").asLong());
        assertTrue(json.get("playable").asBoolean());
    }

    @Test
    void emptyDraft_hasNothingToLeak() throws Exception {
        JsonNode json = mapper.readTree(mapper.writeValueAsString(SolutionResponse.from(caseFile, null)));

        assertTrue(json.get("culpritSuspectId").isNull());
        assertTrue(json.get("explanation").isNull());
        assertEquals(0, json.get("keyEvidenceIds").size());
        assertFalse(json.get("playable").asBoolean());
    }
}
