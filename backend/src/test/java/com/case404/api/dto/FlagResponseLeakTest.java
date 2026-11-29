package com.case404.api.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.util.List;
import java.util.Set;
import java.util.TreeSet;

import org.junit.jupiter.api.Test;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;

/**
 * A flag answer, written as JSON like the controller does, must hold only "correct" and
 * "wrongFlagsLeft", whether it is right or wrong. my-flags must hold only the found pairs.
 */
class FlagResponseLeakTest {

    private final ObjectMapper mapper = JsonMapper.builder().findAndAddModules().build();

    private Set<String> keysOf(Object response) throws Exception {
        JsonNode json = mapper.readTree(mapper.writeValueAsString(response));
        Set<String> keys = new TreeSet<>();
        json.fieldNames().forEachRemaining(keys::add);
        return keys;
    }

    @Test
    void wrongFlag_json_hasOnlyCorrectAndWrongFlagsLeft() throws Exception {
        assertEquals(Set.of("correct", "wrongFlagsLeft"), keysOf(new FlagResponse(false, 3)));
    }

    @Test
    void rightFlag_json_hasOnlyCorrectAndWrongFlagsLeft() throws Exception {
        assertEquals(Set.of("correct", "wrongFlagsLeft"), keysOf(new FlagResponse(true, 5)));
    }

    @Test
    void flag_json_neverContainsTheExplanationOrThePair() throws Exception {
        String json = mapper.writeValueAsString(new FlagResponse(false, 1)).toLowerCase();

        assertFalse(json.contains("explanation") || json.contains("statementid") || json.contains("evidenceid"));
    }

    @Test
    void myFlags_json_hasOnlyFoundAndWrongFlagsLeft() throws Exception {
        MyFlagsResponse response = new MyFlagsResponse(List.of(new MyFlagsResponse.FoundPair(7L, 4L)), 4);

        assertEquals(Set.of("found", "wrongFlagsLeft"), keysOf(response));
    }

    @Test
    void myFlags_foundPair_hasOnlyTheTwoIds() throws Exception {
        assertEquals(Set.of("evidenceId", "statementId"), keysOf(new MyFlagsResponse.FoundPair(7L, 4L)));
    }

    @Test
    void myFlags_json_doesNotContainTheWordExplanation() throws Exception {
        MyFlagsResponse response = new MyFlagsResponse(List.of(new MyFlagsResponse.FoundPair(7L, 4L)), 4);

        assertFalse(mapper.writeValueAsString(response).toLowerCase().contains("explanation"));
    }
}
