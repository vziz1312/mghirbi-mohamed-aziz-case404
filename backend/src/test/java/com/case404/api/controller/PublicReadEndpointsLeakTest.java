package com.case404.api.controller;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.case404.api.config.SecurityConfig;
import com.case404.api.dto.CaseResponse;
import com.case404.api.dto.EvidenceResponse;
import com.case404.api.dto.SuspectResponse;
import com.case404.api.model.CaseFile;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.CaseSolutionRepository;
import com.case404.api.repository.StatementContradictionRepository;
import com.case404.api.repository.SuspectReactionRepository;
import com.case404.api.repository.UserRepository;
import com.case404.api.security.JwtService;
import com.case404.api.seed.DataSeeder;
import com.case404.api.service.CaseFileService;
import com.case404.api.service.EvidenceService;
import com.case404.api.service.SuspectService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * The public GETs, as an anonymous visitor sees them: real Spring MVC JSON, real security rules,
 * and the real case 001 built by the real DataSeeder. No hidden content may come out.
 * (PublicResponsesLeakTest does the same with its own mapper; this one goes through the MVC layer.)
 */
@WebMvcTest(controllers = {CaseController.class, SuspectController.class, EvidenceController.class})
@Import(SecurityConfig.class)
class PublicReadEndpointsLeakTest {

    private static final List<String> FORBIDDEN =
            List.of("culprit", "solution", "reaction", "contradiction", "explanation", "keyevidence");

    @Autowired
    private MockMvc mvc;

    // Mocked services return the DTOs of the seeded case; no database is involved
    @MockitoBean
    private CaseFileService caseService;
    @MockitoBean
    private SuspectService suspectService;
    @MockitoBean
    private EvidenceService evidenceService;
    // Needed by the security filter
    @MockitoBean
    private JwtService jwtService;
    @MockitoBean
    private UserRepository userRepository;

    private final ObjectMapper mapper = new ObjectMapper();

    @BeforeEach
    void seedCase001() {
        CaseFileRepository cases = mock(CaseFileRepository.class);
        new DataSeeder(cases, mock(CaseSolutionRepository.class), mock(SuspectReactionRepository.class),
                mock(StatementContradictionRepository.class)).run();
        ArgumentCaptor<CaseFile> captor = ArgumentCaptor.forClass(CaseFile.class);
        verify(cases).saveAndFlush(captor.capture());
        CaseFile seeded = captor.getValue();

        when(caseService.findAll()).thenReturn(List.of(CaseResponse.from(seeded, true, 0)));
        when(suspectService.findAll(1L))
                .thenReturn(seeded.getSuspects().stream().map(SuspectResponse::from).toList());
        when(evidenceService.findAll(1L, null))
                .thenReturn(seeded.getEvidence().stream().map(EvidenceResponse::from).toList());
    }

    @Test
    void cases_list_isPublicAndHasNoHiddenContent() throws Exception {
        String body = mvc.perform(get("/api/cases")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        assertNoForbiddenWord(body);
    }

    @Test
    void suspects_ofACase_arePublicAndHaveNoHiddenContent() throws Exception {
        String body = mvc.perform(get("/api/suspects").param("caseId", "1")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        assertNoForbiddenWord(body);
    }

    @Test
    void evidence_ofACase_isPublic_hasNoHiddenContent_andContentIsAnObject() throws Exception {
        String body = mvc.perform(get("/api/evidence").param("caseId", "1")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        assertNoForbiddenWord(body);
        // @JsonRawValue must write the content as a real JSON object, not as an escaped string
        JsonNode e02 = null;
        for (JsonNode item : mapper.readTree(body)) {
            if ("E02".equals(item.get("code").asText())) {
                e02 = item;
            }
        }
        assertTrue(e02 != null && e02.get("content").isObject(), "E02 content must be a JSON object");
    }

    private void assertNoForbiddenWord(String json) {
        String lower = json.toLowerCase();
        for (String word : FORBIDDEN) {
            assertFalse(lower.contains(word), "public response contains \"" + word + "\": " + json);
        }
    }
}
