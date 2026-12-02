package com.case404.api.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.test.web.servlet.ResultActions;

/** The hint endpoints over HTTP. See HintsAndHerringHttpSetup for the data. */
class HintEndpointsTest extends HintsAndHerringHttpSetup {

    private static final String HINTS_URL = "/api/cases/5/hints";
    private static final String REVEAL_URL = "/api/cases/5/hints/reveal";
    private static final String MINE_URL = "/api/cases/5/my-hints";

    private ResultActions putHints(String user, String body) throws Exception {
        return mvc.perform(as(user, json(put(HINTS_URL), body)));
    }

    private ResultActions reveal(String user, int index) throws Exception {
        return mvc.perform(as(user, json(post(REVEAL_URL), "{\"index\":" + index + "}")));
    }

    private String body(ResultActions result) throws Exception {
        return result.andReturn().getResponse().getContentAsString();
    }

    // ---- PUT /hints ----

    @ParameterizedTest
    @ValueSource(strings = {"alice", "root"})   // the owner, then an ADMIN
    void putHints_savesThem_andTheyCanBeReadBack(String user) throws Exception {
        putHints(user, "{\"hints\":[\"new one\",\"new two\"]}").andExpect(status().isOk());

        mvc.perform(as(user, get(HINTS_URL)))
                .andExpect(status().isOk())
                .andExpect(content().json("{\"hints\":[\"new one\",\"new two\"]}", true));
    }

    @Test
    void putHints_byANonOwner_is403_andChangesNothing() throws Exception {
        putHints("bob", "{\"hints\":[\"hacked\"]}").andExpect(status().isForbidden());

        assertEquals(HINTS, caseFile.getHints());
    }

    @Test
    void getAllHints_byANonOwner_is403_withoutAnyHint() throws Exception {
        String answer = body(mvc.perform(as("bob", get(HINTS_URL))).andExpect(status().isForbidden()));

        assertFalse(answer.contains("secret-"), answer);
    }

    @Test
    void hints_anonymous_is401() throws Exception {
        putHints(null, "{\"hints\":[]}").andExpect(status().isUnauthorized());
        mvc.perform(get(HINTS_URL)).andExpect(status().isUnauthorized());

        assertEquals(HINTS, caseFile.getHints());
    }

    @ParameterizedTest
    @ValueSource(strings = {"{\"hints\":[\"a\",\"b\",\"c\",\"d\"]}",   // more than 3
            "{\"hints\":[\"   \"]}",                                    // blank
            "{\"hints\":[\"\"]}",
            "{\"hints\":null}",
            "{}"})
    void putHints_withABadList_is400_andChangesNothing(String request) throws Exception {
        putHints("alice", request)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors").isNotEmpty());

        assertEquals(HINTS, caseFile.getHints());
    }

    @Test
    void putHints_acceptsExactly200Characters_andRefuses201() throws Exception {
        putHints("alice", "{\"hints\":[\"" + "x".repeat(200) + "\"]}").andExpect(status().isOk());

        putHints("alice", "{\"hints\":[\"" + "y".repeat(201) + "\"]}").andExpect(status().isBadRequest());

        assertEquals(List.of("x".repeat(200)), caseFile.getHints());
    }

    @Test
    void putHints_emptyList_clearsThem() throws Exception {
        putHints("alice", "{\"hints\":[]}").andExpect(status().isOk());

        mvc.perform(as("alice", get(HINTS_URL))).andExpect(content().json("{\"hints\":[]}", true));
        mvc.perform(get("/api/cases/5")).andExpect(jsonPath("$.hintCount").value(0))
                .andExpect(jsonPath("$.playable").value(true));   // no hint, still playable
    }

    // ---- POST /hints/reveal ----

    @Test
    void reveal_returnsThatHintOnly() throws Exception {
        reveal("bob", 1)
                .andExpect(status().isOk())
                .andExpect(content().json("{\"index\":1,\"hint\":\"secret-alpha\",\"total\":3}", true));
    }

    @Test
    void reveal_sameIndexAgain_costsNothing() throws Exception {
        String first = body(reveal("bob", 1));
        String again = body(reveal("bob", 1).andExpect(status().isOk()));

        assertEquals(first, again);
        assertEquals(1, progressRows.get(2L).getRevealedCount());
    }

    @Test
    void reveal_skippingAhead_is409() throws Exception {
        String answer = body(reveal("bob", 2).andExpect(status().isConflict()));

        assertFalse(answer.contains("secret-"), answer);
        assertTrue(progressRows.isEmpty());
    }

    @Test
    void reveal_pastTheLastHint_is409() throws Exception {
        caseFile.replaceHints(List.of("secret-alpha", "secret-bravo"));
        reveal("bob", 1).andExpect(status().isOk());
        reveal("bob", 2).andExpect(status().isOk());

        reveal("bob", 3).andExpect(status().isConflict());

        assertEquals(2, progressRows.get(2L).getRevealedCount());
    }

    @ParameterizedTest
    @ValueSource(strings = {"{\"index\":4}", "{\"index\":0}", "{}"})
    void reveal_badIndex_is400(String request) throws Exception {
        mvc.perform(as("bob", json(post(REVEAL_URL), request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.index").exists());
    }

    @Test
    void reveal_byTheAuthor_is403() throws Exception {
        reveal("alice", 1).andExpect(status().isForbidden());
    }

    @Test
    void reveal_onACaseWithNoHints_is409() throws Exception {
        caseFile.replaceHints(List.of());

        reveal("bob", 1).andExpect(status().isConflict());
    }

    @Test
    void reveal_onASolvedCase_is409() throws Exception {
        solvedByBob.add(5L);

        reveal("bob", 1).andExpect(status().isConflict());
    }

    @Test
    void reveal_anonymous_is401() throws Exception {
        reveal(null, 1).andExpect(status().isUnauthorized());   // null = no token

        assertTrue(progressRows.isEmpty());
    }

    // ---- GET /my-hints ----

    @Test
    void myHints_showsOnlyTheRevealedOnes_andTheTotal_onEveryCall() throws Exception {
        mvc.perform(as("bob", get(MINE_URL))).andExpect(content().json("{\"revealed\":[],\"total\":3}", true));
        reveal("bob", 1);

        for (int call = 0; call < 2; call++) {
            mvc.perform(as("bob", get(MINE_URL)))
                    .andExpect(status().isOk())
                    .andExpect(content().json("{\"revealed\":[\"secret-alpha\"],\"total\":3}", true));
        }
    }

    @Test
    void myHints_anonymous_is401() throws Exception {
        mvc.perform(get(MINE_URL)).andExpect(status().isUnauthorized());
    }

    // ---- the normal case data ----

    @ParameterizedTest
    @CsvSource(value = {"/api/cases,null", "/api/cases/5,null", "/api/cases,bob", "/api/cases/5,bob",
            "/api/cases,alice", "/api/cases/5,alice"}, nullValues = "null")
    void caseData_neverContainsHintTexts_onlyTheCount(String url, String user) throws Exception {
        String answer = body(mvc.perform(as(user, get(url))).andExpect(status().isOk()));

        assertFalse(answer.contains("secret-"), answer);
        assertTrue(answer.contains("\"hintCount\":3"), answer);
    }
}
