package com.case404.api.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.util.Set;
import java.util.TreeSet;

import org.junit.jupiter.api.Test;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;

/** GET my-status, written as JSON like the controller does, must never carry solution data. */
class MyStatusResponseLeakTest {

    private final ObjectMapper mapper = JsonMapper.builder().findAndAddModules().build();

    private String jsonOf(MyStatusResponse response) throws Exception {
        return mapper.writeValueAsString(response);
    }

    @Test
    void unsolved_json_doesNotContainTheSolution() throws Exception {
        String json = jsonOf(new MyStatusResponse(1, 2, false, false, null)).toLowerCase();

        assertFalse(json.contains("explanation"));
        assertFalse(json.contains("keyevidence"));
        assertFalse(json.contains("culprit"));
    }

    @Test
    void solved_json_doesNotContainTheSolutionEither() throws Exception {
        String json = jsonOf(new MyStatusResponse(2, 1, true, false, 15)).toLowerCase();

        assertFalse(json.contains("explanation"));
        assertFalse(json.contains("keyevidence"));
        assertFalse(json.contains("culprit"));
    }

    @Test
    void json_hasExactlyTheFiveStatusKeys_andPointsAreNullWhenUnsolved() throws Exception {
        JsonNode json = mapper.readTree(jsonOf(new MyStatusResponse(1, 2, false, false, null)));
        Set<String> keys = new TreeSet<>();
        json.fieldNames().forEachRemaining(keys::add);

        assertEquals(Set.of("attemptsLeft", "attemptsUsed", "locked", "pointsEarned", "solved"), keys);
        assertEquals(true, json.get("pointsEarned").isNull());
    }
}
