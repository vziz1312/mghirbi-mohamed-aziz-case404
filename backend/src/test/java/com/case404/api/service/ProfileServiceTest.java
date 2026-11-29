package com.case404.api.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.test.util.ReflectionTestUtils;

import com.case404.api.dto.ProfileResponse;
import com.case404.api.dto.ProfileResponse.ActivityDay;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.model.AppUser;
import com.case404.api.model.Attempt;
import com.case404.api.model.CaseFile;
import com.case404.api.model.Difficulty;
import com.case404.api.repository.AttemptRepository;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.UserRepository;

/**
 * Profile rules, with every repository mocked. Player "nora" has id 10; "today" is 2026-11-29 (UTC),
 * so the 365-day window runs from 2025-11-30 to 2026-11-29.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ProfileServiceTest {

    private static final Long USER_ID = 10L;
    private static final LocalDate TODAY = LocalDate.of(2026, 11, 29);

    @Mock UserRepository userRepository;
    @Mock AttemptRepository attemptRepository;
    @Mock CaseFileRepository caseRepository;

    @InjectMocks ProfileService service;

    @BeforeEach
    void setUp() {
        AppUser nora = new AppUser();
        nora.setUsername("nora");
        ReflectionTestUtils.setField(nora, "id", USER_ID);
        when(userRepository.findByUsername("nora")).thenReturn(Optional.of(nora));
        when(attemptRepository.findByUserIdAndCorrectTrueOrderByCreatedAt(USER_ID)).thenReturn(List.of());
        when(caseRepository.countByAuthorUsername("nora")).thenReturn(0L);
    }

    // ---- helpers ----

    private Attempt solve(long caseId, String title, Difficulty difficulty, Integer points, String instant) {
        CaseFile c = new CaseFile();
        ReflectionTestUtils.setField(c, "id", caseId);
        c.setTitle(title);
        c.setDifficulty(difficulty);
        Attempt a = new Attempt();
        a.setCaseFile(c);
        a.setCorrect(true);
        a.setPointsEarned(points);
        ReflectionTestUtils.setField(a, "createdAt", Instant.parse(instant));
        return a;
    }

    private void solved(Attempt... attempts) {
        when(attemptRepository.findByUserIdAndCorrectTrueOrderByCreatedAt(USER_ID)).thenReturn(List.of(attempts));
    }

    private ProfileResponse profile() {
        return service.profile("nora", TODAY);
    }

    // ---- empty and unknown ----

    @Test
    void emptyUser_hasZeroEverythingAndEmptyLists() {
        ProfileResponse p = profile();

        assertEquals("nora", p.username());
        assertEquals(0, p.totalPoints());
        assertEquals(0, p.solvedCount());
        assertEquals(0, p.createdCount());
        assertTrue(p.solved().isEmpty());
        assertTrue(p.activity().isEmpty());
    }

    @Test
    void unknownUser_isNotFound() {
        assertThrows(ResourceNotFoundException.class, () -> service.profile("ghost", TODAY));
    }

    @Test
    void createdCount_comesFromTheCasesTheUserWrote() {
        when(caseRepository.countByAuthorUsername("nora")).thenReturn(4L);

        assertEquals(4, profile().createdCount());
    }

    // ---- solves, points, days ----

    @Test
    void severalSolvesOnDifferentDays_giveOneActivityDayEach_oldestFirst() {
        solved(
                solve(1, "The Last Photograph", Difficulty.EASY, 10, "2026-11-03T09:00:00Z"),
                solve(2, "Night Ferry", Difficulty.MEDIUM, 15, "2026-11-12T20:00:00Z"),
                solve(3, "Cold Ledger", Difficulty.HARD, 30, "2026-11-28T08:30:00Z"));

        ProfileResponse p = profile();

        assertEquals(3, p.solvedCount());
        assertEquals(List.of(
                new ActivityDay(LocalDate.of(2026, 11, 3), 1),
                new ActivityDay(LocalDate.of(2026, 11, 12), 1),
                new ActivityDay(LocalDate.of(2026, 11, 28), 1)), p.activity());
    }

    @Test
    void solvedList_isMostRecentFirst_withTheFieldsOfTheSolve() {
        solved(
                solve(1, "The Last Photograph", Difficulty.EASY, 10, "2026-11-03T09:00:00Z"),
                solve(3, "Cold Ledger", Difficulty.HARD, 30, "2026-11-28T08:30:00Z"));

        List<ProfileResponse.SolvedCase> list = profile().solved();

        assertEquals(List.of(3L, 1L), list.stream().map(ProfileResponse.SolvedCase::caseId).toList());
        assertEquals("Cold Ledger", list.get(0).title());
        assertEquals(Difficulty.HARD, list.get(0).difficulty());
        assertEquals(30, list.get(0).pointsEarned());
        assertEquals(Instant.parse("2026-11-28T08:30:00Z"), list.get(0).solvedAt());
    }

    @Test
    void severalSolvesOnTheSameDay_areCountedTogether() {
        solved(
                solve(1, "A", Difficulty.EASY, 10, "2026-11-12T01:00:00Z"),
                solve(2, "B", Difficulty.EASY, 10, "2026-11-12T12:00:00Z"),
                solve(3, "C", Difficulty.EASY, 10, "2026-11-12T23:59:59Z"));

        assertEquals(List.of(new ActivityDay(LocalDate.of(2026, 11, 12), 3)), profile().activity());
    }

    @Test
    void totalPoints_isTheSumOfThePointsOfEverySolve() {
        solved(
                solve(1, "A", Difficulty.EASY, 10, "2026-11-01T10:00:00Z"),
                solve(2, "B", Difficulty.MEDIUM, 15, "2026-11-02T10:00:00Z"),
                solve(3, "C", Difficulty.HARD, 15, "2026-11-03T10:00:00Z"));

        assertEquals(40, profile().totalPoints());
    }

    @Test
    void aSolveWithoutPoints_countsAsZero() {
        solved(solve(1, "A", Difficulty.EASY, null, "2026-11-01T10:00:00Z"),
               solve(2, "B", Difficulty.EASY, 10, "2026-11-02T10:00:00Z"));

        ProfileResponse p = profile();

        assertEquals(10, p.totalPoints());
        assertEquals(0, p.solved().get(1).pointsEarned());
    }

    // ---- UTC buckets ----

    @Test
    void days_areCutAtUtcMidnight() {
        solved(
                solve(1, "A", Difficulty.EASY, 10, "2026-11-12T23:30:00Z"),
                solve(2, "B", Difficulty.EASY, 10, "2026-11-13T00:30:00Z"));

        assertEquals(List.of(
                new ActivityDay(LocalDate.of(2026, 11, 12), 1),
                new ActivityDay(LocalDate.of(2026, 11, 13), 1)), profile().activity());
    }

    // ---- the 365-day window ----

    @Test
    void activity_includesTheFirstAndLastDayOfTheWindow() {
        solved(
                solve(1, "A", Difficulty.EASY, 10, "2025-11-30T00:00:00Z"),   // today - 364: first day
                solve(2, "B", Difficulty.EASY, 10, "2026-11-29T23:59:59Z"));  // today: last day

        assertEquals(List.of(
                new ActivityDay(LocalDate.of(2025, 11, 30), 1),
                new ActivityDay(LocalDate.of(2026, 11, 29), 1)), profile().activity());
    }

    @Test
    void activity_leavesOutDaysOlderThanTheWindow_butTheSolveStillCounts() {
        solved(solve(1, "Old case", Difficulty.HARD, 30, "2025-11-29T23:59:59Z"));   // today - 365: just outside

        ProfileResponse p = profile();

        assertTrue(p.activity().isEmpty());
        assertEquals(1, p.solvedCount());
        assertEquals(30, p.totalPoints());
        assertEquals(1, p.solved().size());
    }

    @Test
    void activity_leavesOutDaysAfterToday() {
        solved(solve(1, "Clock skew", Difficulty.EASY, 10, "2026-11-30T00:00:00Z"));

        assertTrue(profile().activity().isEmpty());
    }

    // ---- one solve per case ----

    @Test
    void severalCorrectAttemptsOnOneCase_countAsOneSolve_theEarliestOne() {
        solved(
                solve(1, "The Last Photograph", Difficulty.EASY, 10, "2026-11-03T09:00:00Z"),
                solve(1, "The Last Photograph", Difficulty.EASY, 5, "2026-11-20T09:00:00Z"));   // duplicate: ignored

        ProfileResponse p = profile();

        assertEquals(1, p.solvedCount());
        assertEquals(10, p.totalPoints());
        assertEquals(Instant.parse("2026-11-03T09:00:00Z"), p.solved().get(0).solvedAt());
        assertEquals(List.of(new ActivityDay(LocalDate.of(2026, 11, 3), 1)), p.activity());
    }

    // ---- only this user ----

    @Test
    void everyQuery_usesTheIdOfTheLoggedInUser_andNothingElseIsAsked() {
        profile();

        verify(userRepository).findByUsername("nora");
        verify(attemptRepository).findByUserIdAndCorrectTrueOrderByCreatedAt(USER_ID);
        verify(caseRepository).countByAuthorUsername("nora");
        verifyNoMoreInteractions(userRepository, attemptRepository, caseRepository);
    }
}
