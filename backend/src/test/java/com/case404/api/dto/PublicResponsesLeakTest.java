package com.case404.api.dto;

import com.case404.api.model.CaseFile;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.CaseSolutionRepository;
import com.case404.api.repository.StatementContradictionRepository;
import com.case404.api.repository.SuspectReactionRepository;
import com.case404.api.seed.DataSeeder;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verify;

/**
 * The hidden content (solution, reactions, contradictions) must never leave the API.
 * This test seeds the REAL case 001 with the real DataSeeder, turns it into the three
 * public responses (case, suspects, evidence), writes them as JSON exactly like the
 * controllers do, and looks for forbidden words in the result.
 */
@ExtendWith(MockitoExtension.class)
class PublicResponsesLeakTest {

    private static final List<String> FORBIDDEN = List.of("culprit", "solution", "reaction", "contradiction");

    @Mock CaseFileRepository cases;
    @Mock CaseSolutionRepository solutions;
    @Mock SuspectReactionRepository reactions;
    @Mock StatementContradictionRepository contradictions;

    private final ObjectMapper mapper = JsonMapper.builder().findAndAddModules().build();
    private CaseFile seeded;

    @BeforeEach
    void seedCase001() {
        new DataSeeder(cases, solutions, reactions, contradictions).run();
        ArgumentCaptor<CaseFile> captor = ArgumentCaptor.forClass(CaseFile.class);
        verify(cases).saveAndFlush(captor.capture());
        seeded = captor.getValue();
    }

    @Test
    void caseResponse_hasNoHiddenContent() throws Exception {
        assertNoForbiddenWord(mapper.writeValueAsString(CaseResponse.from(seeded, true, 0)));
    }

    @Test
    void seededCase001_isPlayable_andThePublicJsonOnlyCarriesTheFlag() throws Exception {
        // The real seeder gives case 001 four suspects, five evidence items and a solution
        assertTrue(com.case404.api.model.PlayableRule.isPlayable(seeded, true));

        String json = mapper.writeValueAsString(CaseResponse.from(seeded, true, 0));

        assertTrue(json.contains("\"playable\":true"), json);
        assertNoForbiddenWord(json);   // the flag says "playable", never what the solution is
    }

    @Test
    void suspectResponses_haveNoHiddenContent() throws Exception {
        List<SuspectResponse> body = seeded.getSuspects().stream().map(SuspectResponse::from).toList();
        assertNoForbiddenWord(mapper.writeValueAsString(body));
    }

    @Test
    void evidenceResponses_haveNoHiddenContent() throws Exception {
        List<EvidenceResponse> body = seeded.getEvidence().stream().map(EvidenceResponse::from).toList();
        assertNoForbiddenWord(mapper.writeValueAsString(body));
    }

    @Test
    void evidenceContent_isWrittenAsARealJsonObject() throws Exception {
        EvidenceResponse e02 = seeded.getEvidence().stream()
                .filter(e -> e.getCode().equals("E02")).map(EvidenceResponse::from).findFirst().orElseThrow();

        JsonNode json = mapper.readTree(mapper.writeValueAsString(e02));

        assertTrue(json.get("content").isObject(), "content must be an object, not an escaped string");
        assertTrue(json.get("content").get("rows").isArray());
        assertTrue(json.get("type").asText().equals("TABLE"));
    }

    private void assertNoForbiddenWord(String json) {
        String lower = json.toLowerCase();
        for (String word : FORBIDDEN) {
            assertFalse(lower.contains(word), "public response contains \"" + word + "\": " + json);
        }
    }
}
