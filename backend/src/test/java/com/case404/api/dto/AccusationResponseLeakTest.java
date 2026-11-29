package com.case404.api.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Set;
import java.util.TreeSet;

import org.junit.jupiter.api.Test;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;

/** A wrong answer, written as JSON like the controller does, must hold only two keys. */
class AccusationResponseLeakTest {

    private final ObjectMapper mapper = JsonMapper.builder().findAndAddModules().build();

    private Set<String> keysOf(AccusationResponse response) throws Exception {
        JsonNode json = mapper.readTree(mapper.writeValueAsString(response));
        Set<String> keys = new TreeSet<>();
        json.fieldNames().forEachRemaining(keys::add);
        return keys;
    }

    @Test
    void wrongAnswer_json_hasOnlyCorrectAndAttemptsLeft() throws Exception {
        assertEquals(Set.of("attemptsLeft", "correct"), keysOf(AccusationResponse.wrong(2)));
    }

    @Test
    void wrongAnswer_json_doesNotContainTheWordExplanation() throws Exception {
        String json = mapper.writeValueAsString(AccusationResponse.wrong(1)).toLowerCase();

        assertTrue(!json.contains("explanation") && !json.contains("keyevidence"));
    }

    @Test
    void correctAnswer_json_hasEveryField() throws Exception {
        AccusationResponse right = AccusationResponse.right(2, 20, 1, "Because.", Set.of(1L, 2L));

        assertEquals(Set.of("attemptsLeft", "attemptsUsed", "correct", "explanation",
                "keyEvidenceIds", "pointsEarned"), keysOf(right));
    }
}
