package com.case404.api.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import com.case404.api.model.AppUser;
import com.case404.api.model.Attempt;
import com.case404.api.model.CaseFile;
import com.case404.api.model.Difficulty;
import com.case404.api.repository.AttemptRepository;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.UserRepository;
import com.case404.api.service.ProfileService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.json.JsonMapper;

/**
 * The profile, written as JSON like the controller does, must only hold the user's own results:
 * no solution data (explanation, key evidence, culprit), no email, and nothing of another user.
 */
class ProfileResponseLeakTest {

    // Spring Boot turns WRITE_DATES_AS_TIMESTAMPS off (and the app does not change it), so the real API
    // writes "2026-11-12", not [2026,11,12]. The test mapper does the same.
    private final ObjectMapper mapper = JsonMapper.builder().findAndAddModules()
            .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS).build();

    private final ProfileResponse sample = new ProfileResponse("nora", null, null, 30, 1, 2,
            List.of(new ProfileResponse.SolvedCase(1L, "The Last Photograph", Difficulty.HARD, 30,
                    Instant.parse("2026-11-12T20:00:00Z"))),
            List.of(new ProfileResponse.ActivityDay(LocalDate.of(2026, 11, 12), 1)));

    private Set<String> keysOf(JsonNode json) {
        Set<String> keys = new TreeSet<>();
        json.fieldNames().forEachRemaining(keys::add);
        return keys;
    }

    private JsonNode json(Object value) throws Exception {
        return mapper.readTree(mapper.writeValueAsString(value));
    }

    @Test
    void profile_json_hasExactlyTheDocumentedKeys() throws Exception {
        assertEquals(Set.of("activity", "createdCount", "solved", "solvedCount", "totalPoints", "username"),
                keysOf(json(sample)));
    }

    @Test
    void profile_json_showsDisplayNameAndAvatarOnlyWhenSet() throws Exception {
        ProfileResponse withBoth = new ProfileResponse("nora", "Nora Vale", "key", 0, 0, 0, List.of(), List.of());

        assertEquals(Set.of("activity", "avatar", "createdCount", "displayName", "solved", "solvedCount",
                "totalPoints", "username"), keysOf(json(withBoth)));
    }

    @Test
    void solvedCase_json_hasOnlyTheFieldsOfTheSolve() throws Exception {
        assertEquals(Set.of("caseId", "difficulty", "pointsEarned", "solvedAt", "title"),
                keysOf(json(sample).get("solved").get(0)));
    }

    @Test
    void activityDay_json_hasOnlyDateAndCount() throws Exception {
        assertEquals(Set.of("count", "date"), keysOf(json(sample).get("activity").get(0)));
    }

    @Test
    void profile_json_hasNoSolutionDataAndNoEmail() throws Exception {
        String text = mapper.writeValueAsString(sample).toLowerCase();

        for (String forbidden : List.of("explanation", "keyevidence", "culprit", "email", "password", "token")) {
            assertFalse(text.contains(forbidden), "the profile must not contain: " + forbidden);
        }
    }

    @Test
    void profile_json_writesDatesAsPlainStrings() throws Exception {
        JsonNode json = json(sample);

        assertEquals("2026-11-12", json.get("activity").get(0).get("date").asText());
        assertEquals("2026-11-12T20:00:00Z", json.get("solved").get(0).get("solvedAt").asText());
    }

    /** Two users solved cases. The profile of one of them must not mention the other's cases. */
    @Test
    void profileBuiltByTheService_neverContainsAnotherUsersData() throws Exception {
        UserRepository users = mock(UserRepository.class);
        AttemptRepository attempts = mock(AttemptRepository.class);
        CaseFileRepository cases = mock(CaseFileRepository.class);

        AppUser nora = user("nora", 10L);
        AppUser other = user("other", 11L);
        when(users.findByUsername("nora")).thenReturn(Optional.of(nora));
        when(users.findByUsername("other")).thenReturn(Optional.of(other));
        when(attempts.findByUserIdAndCorrectTrueOrderByCreatedAt(10L))
                .thenReturn(List.of(attempt("Noras Case", 1L)));
        when(attempts.findByUserIdAndCorrectTrueOrderByCreatedAt(11L))
                .thenReturn(List.of(attempt("Secret Case Of Another User", 2L)));

        String text = mapper.writeValueAsString(new ProfileService(users, attempts, cases).profile("nora"));

        assertFalse(text.contains("Secret Case Of Another User"));
        assertFalse(text.contains("other"));
        assertEquals(1, mapper.readTree(text).get("solvedCount").asInt());
    }

    private AppUser user(String username, Long id) {
        AppUser u = new AppUser();
        u.setUsername(username);
        ReflectionTestUtils.setField(u, "id", id);
        return u;
    }

    private Attempt attempt(String title, Long caseId) {
        CaseFile c = new CaseFile();
        ReflectionTestUtils.setField(c, "id", caseId);
        c.setTitle(title);
        c.setDifficulty(Difficulty.EASY);
        Attempt a = new Attempt();
        a.setCaseFile(c);
        a.setCorrect(true);
        a.setPointsEarned(10);
        return a;
    }
}
