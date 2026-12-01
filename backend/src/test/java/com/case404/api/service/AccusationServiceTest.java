package com.case404.api.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import com.case404.api.dto.AccusationRequest;
import com.case404.api.dto.AccusationResponse;
import com.case404.api.dto.MySolutionResponse;
import com.case404.api.dto.MyStatusResponse;
import com.case404.api.exception.AccusationRefusedException;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.model.AppUser;
import com.case404.api.model.Attempt;
import com.case404.api.model.CaseFile;
import com.case404.api.model.CaseSolution;
import com.case404.api.model.Difficulty;
import com.case404.api.model.Evidence;
import com.case404.api.model.Suspect;
import com.case404.api.repository.AttemptRepository;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.CaseSolutionRepository;
import com.case404.api.repository.EvidenceRepository;
import com.case404.api.repository.SuspectRepository;
import com.case404.api.repository.UserRepository;

/**
 * Accusation rules, with every repository mocked.
 * Fixture: case 1 (author "writer"), player "player". Culprit = suspect 100, innocent = 101.
 * Evidence 1, 2, 3 belong to the case; the key evidence is {1, 2}.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AccusationServiceTest {

    private static final Long CASE_ID = 1L;
    private static final Long CULPRIT = 100L;
    private static final Long INNOCENT = 101L;

    @Mock CaseFileRepository caseRepository;
    @Mock UserRepository userRepository;
    @Mock SuspectRepository suspectRepository;
    @Mock EvidenceRepository evidenceRepository;
    @Mock CaseSolutionRepository solutionRepository;
    @Mock AttemptRepository attemptRepository;

    @InjectMocks AccusationService service;

    private CaseFile caseFile;
    private AppUser player;

    @BeforeEach
    void setUp() {
        AppUser writer = user("writer", 5L);
        player = user("player", 10L);

        caseFile = new CaseFile();
        ReflectionTestUtils.setField(caseFile, "id", CASE_ID);
        caseFile.setDifficulty(Difficulty.MEDIUM);
        caseFile.setAuthor(writer);

        Suspect culprit = suspect(CULPRIT, caseFile);
        Suspect innocent = suspect(INNOCENT, caseFile);
        CaseFile otherCase = new CaseFile();
        ReflectionTestUtils.setField(otherCase, "id", 2L);
        Suspect foreignSuspect = suspect(200L, otherCase);

        Evidence e1 = evidence(1L, caseFile);
        Evidence e2 = evidence(2L, caseFile);
        Evidence e3 = evidence(3L, caseFile);
        Evidence foreignEvidence = evidence(9L, otherCase);

        // The case lists must hold its own suspects and evidence: PlayableRule counts them
        caseFile.getSuspects().addAll(List.of(culprit, innocent));
        caseFile.getEvidence().addAll(List.of(e1, e2, e3));
        when(solutionRepository.existsByCaseFileId(CASE_ID)).thenReturn(true);

        CaseSolution solution = new CaseSolution();
        solution.setCaseFile(caseFile);
        solution.setCulprit(culprit);
        solution.getKeyEvidenceIds().addAll(Set.of(1L, 2L));
        solution.setExplanation("The ledger proves it.");

        when(userRepository.findByUsername("player")).thenReturn(Optional.of(player));
        when(caseRepository.findById(CASE_ID)).thenReturn(Optional.of(caseFile));
        when(caseRepository.existsById(CASE_ID)).thenReturn(true);
        when(solutionRepository.findByCaseFileId(CASE_ID)).thenReturn(Optional.of(solution));
        when(suspectRepository.findById(CULPRIT)).thenReturn(Optional.of(culprit));
        when(suspectRepository.findById(INNOCENT)).thenReturn(Optional.of(innocent));
        when(suspectRepository.findById(200L)).thenReturn(Optional.of(foreignSuspect));
        when(evidenceRepository.findAllById(any())).thenAnswer(inv -> {
            Iterable<Long> ids = inv.getArgument(0);
            List<Evidence> all = List.of(e1, e2, e3, foreignEvidence);
            return all.stream().filter(e -> {
                for (Long id : ids) {
                    if (id.equals(e.getId())) return true;
                }
                return false;
            }).toList();
        });
        when(attemptRepository.countByUserIdAndCaseFileId(10L, CASE_ID)).thenReturn(0L);
        when(attemptRepository.existsByUserIdAndCaseFileIdAndCorrectTrue(10L, CASE_ID)).thenReturn(false);
    }

    // ---- helpers ----

    private AppUser user(String username, Long id) {
        AppUser u = new AppUser();
        u.setUsername(username);
        ReflectionTestUtils.setField(u, "id", id);
        return u;
    }

    private Suspect suspect(Long id, CaseFile owner) {
        Suspect s = new Suspect();
        ReflectionTestUtils.setField(s, "id", id);
        s.setCaseFile(owner);
        return s;
    }

    private Evidence evidence(Long id, CaseFile owner) {
        Evidence e = new Evidence();
        ReflectionTestUtils.setField(e, "id", id);
        e.setCaseFile(owner);
        return e;
    }

    private AccusationRequest accuse(Long suspectId, Long... evidenceIds) {
        return new AccusationRequest(suspectId, Set.of(evidenceIds));
    }

    private void alreadyUsed(long attempts) {
        when(attemptRepository.countByUserIdAndCaseFileId(10L, CASE_ID)).thenReturn(attempts);
    }

    private AccusationRefusedException refused(AccusationRequest request) {
        return assertThrows(AccusationRefusedException.class, () -> service.accuse(CASE_ID, "player", request));
    }

    // ---- exact-set equality ----

    @Test
    void culpritWithExactKeyEvidence_isCorrect() {
        AccusationResponse r = service.accuse(CASE_ID, "player", accuse(CULPRIT, 1L, 2L));

        assertTrue(r.correct());
        assertEquals(Set.of(1L, 2L), r.keyEvidenceIds());
    }

    @Test
    void culpritWithSupersetOfEvidence_isWrong() {
        assertFalse(service.accuse(CASE_ID, "player", accuse(CULPRIT, 1L, 2L, 3L)).correct());
    }

    @Test
    void culpritWithSubsetOfEvidence_isWrong() {
        assertFalse(service.accuse(CASE_ID, "player", accuse(CULPRIT, 1L)).correct());
    }

    @Test
    void innocentWithExactKeyEvidence_isWrong() {
        assertFalse(service.accuse(CASE_ID, "player", accuse(INNOCENT, 1L, 2L)).correct());
    }

    // ---- a wrong answer reveals nothing ----

    @Test
    void wrongAnswer_hasNoExplanationNorEvidenceNorPoints() {
        AccusationResponse r = service.accuse(CASE_ID, "player", accuse(INNOCENT, 1L, 2L));

        assertNull(r.explanation());
        assertNull(r.keyEvidenceIds());
        assertNull(r.pointsEarned());
        assertNull(r.attemptsUsed());
    }

    @Test
    void wrongSuspectAndWrongEvidence_lookExactlyTheSame() {
        AccusationResponse wrongSuspect = service.accuse(CASE_ID, "player", accuse(INNOCENT, 1L, 2L));
        AccusationResponse wrongEvidence = service.accuse(CASE_ID, "player", accuse(CULPRIT, 1L, 3L));

        assertEquals(wrongSuspect, wrongEvidence);
    }

    @Test
    void wrongAnswers_countDownTheAttemptsLeft() {
        assertEquals(2, service.accuse(CASE_ID, "player", accuse(INNOCENT, 1L)).attemptsLeft());
        alreadyUsed(1);
        assertEquals(1, service.accuse(CASE_ID, "player", accuse(INNOCENT, 1L)).attemptsLeft());
        alreadyUsed(2);
        assertEquals(0, service.accuse(CASE_ID, "player", accuse(INNOCENT, 1L)).attemptsLeft());
    }

    // ---- correct answer ----

    @Test
    void correctAnswer_returnsExplanationAndAttemptsUsed() {
        alreadyUsed(1);

        AccusationResponse r = service.accuse(CASE_ID, "player", accuse(CULPRIT, 1L, 2L));

        assertEquals("The ledger proves it.", r.explanation());
        assertEquals(2, r.attemptsUsed());
        assertEquals(1, r.attemptsLeft());
    }

    // ---- 3-attempt lock ----

    @Test
    void afterThreeAttempts_caseIsLocked_409_andNothingIsSaved() {
        alreadyUsed(3);

        AccusationRefusedException ex = refused(accuse(CULPRIT, 1L, 2L));

        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
        verify(attemptRepository, never()).save(any());
    }

    @Test
    void lockedCase_neverRevealsTheExplanation() {
        alreadyUsed(3);

        AccusationRefusedException ex = refused(accuse(CULPRIT, 1L, 2L));

        assertFalse(ex.getMessage().contains("ledger"));
    }

    // ---- solved twice ----

    @Test
    void alreadySolved_isRefused_409_andNothingIsSaved() {
        when(attemptRepository.existsByUserIdAndCaseFileIdAndCorrectTrue(10L, CASE_ID)).thenReturn(true);

        AccusationRefusedException ex = refused(accuse(CULPRIT, 1L, 2L));

        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
        verify(attemptRepository, never()).save(any());
    }

    // ---- author ----

    @Test
    void authorCannotSolveTheirOwnCase_403() {
        when(userRepository.findByUsername("writer")).thenReturn(Optional.of(user("writer", 5L)));

        AccusationRefusedException ex = assertThrows(AccusationRefusedException.class,
                () -> service.accuse(CASE_ID, "writer", accuse(CULPRIT, 1L, 2L)));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
        verify(attemptRepository, never()).save(any());
    }

    @Test
    void caseWithNoAuthor_canBePlayed() {
        caseFile.setAuthor(null);

        assertTrue(service.accuse(CASE_ID, "player", accuse(CULPRIT, 1L, 2L)).correct());
    }

    // ---- the case must be playable ----

    @Test
    void caseWithNoSolution_409_listsWhatIsMissing_andCostsNoAttempt() {
        when(solutionRepository.existsByCaseFileId(CASE_ID)).thenReturn(false);

        AccusationRefusedException ex = refused(accuse(CULPRIT, 1L, 2L));

        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
        assertEquals("This case cannot be played yet: Solution saved", ex.getMessage());
        verify(attemptRepository, never()).save(any());
        verify(solutionRepository, never()).findByCaseFileId(any());   // the solution was not even loaded
    }

    @Test
    void caseWithOneSuspectAndOneEvidence_409_evenWithASolution() {
        caseFile.getSuspects().remove(1);
        caseFile.getEvidence().subList(1, 3).clear();

        AccusationRefusedException ex = refused(accuse(CULPRIT, 1L));

        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
        assertEquals("This case cannot be played yet: At least 2 suspects (1 on file); "
                + "At least 2 evidence items (1 on file)", ex.getMessage());
        verify(attemptRepository, never()).save(any());
    }

    @Test
    void unplayableCase_neverRevealsTheSolution() {
        when(solutionRepository.existsByCaseFileId(CASE_ID)).thenReturn(false);

        String message = refused(accuse(CULPRIT, 1L, 2L)).getMessage().toLowerCase();

        assertFalse(message.contains("ledger"));      // text of the fixture's explanation
        assertFalse(message.contains("culprit"));
    }

    @Test
    void authorIsRefusedWith403_beforeThePlayableCheck() {
        when(userRepository.findByUsername("writer")).thenReturn(Optional.of(user("writer", 5L)));
        when(solutionRepository.existsByCaseFileId(CASE_ID)).thenReturn(false);

        AccusationRefusedException ex = assertThrows(AccusationRefusedException.class,
                () -> service.accuse(CASE_ID, "writer", accuse(CULPRIT, 1L, 2L)));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
    }

    // ---- ids must belong to the case ----

    @Test
    void suspectFromAnotherCase_400_andNoAttemptSaved() {
        AccusationRefusedException ex = refused(accuse(200L, 1L, 2L));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        verify(attemptRepository, never()).save(any());
    }

    @Test
    void evidenceFromAnotherCase_400_andNoAttemptSaved() {
        AccusationRefusedException ex = refused(accuse(CULPRIT, 1L, 9L));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        verify(attemptRepository, never()).save(any());
    }

    @Test
    void unknownEvidenceId_400() {
        assertEquals(HttpStatus.BAD_REQUEST, refused(accuse(CULPRIT, 1L, 777L)).getStatus());
    }

    @Test
    void unknownCase_404() {
        when(caseRepository.findById(99L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> service.accuse(99L, "player", accuse(CULPRIT, 1L, 2L)));
    }

    // ---- points ----

    private int pointsFor(Difficulty difficulty, int alreadyUsed) {
        caseFile.setDifficulty(difficulty);
        alreadyUsed(alreadyUsed);
        return service.accuse(CASE_ID, "player", accuse(CULPRIT, 1L, 2L)).pointsEarned();
    }

    @Test
    void points_easy() {
        assertEquals(10, pointsFor(Difficulty.EASY, 0));
        assertEquals(8, pointsFor(Difficulty.EASY, 1));    // 7.5 rounds up
        assertEquals(5, pointsFor(Difficulty.EASY, 2));
    }

    @Test
    void points_medium() {
        assertEquals(20, pointsFor(Difficulty.MEDIUM, 0));
        assertEquals(15, pointsFor(Difficulty.MEDIUM, 1));
        assertEquals(10, pointsFor(Difficulty.MEDIUM, 2));
    }

    @Test
    void points_hard() {
        assertEquals(30, pointsFor(Difficulty.HARD, 0));
        assertEquals(23, pointsFor(Difficulty.HARD, 1));   // 22.5 rounds up
        assertEquals(15, pointsFor(Difficulty.HARD, 2));
    }

    // ---- every accusation is saved ----

    @Test
    void wrongAccusation_isSavedWithDateEvidenceAndFlag() {
        service.accuse(CASE_ID, "player", accuse(INNOCENT, 1L, 3L));

        ArgumentCaptor<Attempt> captor = ArgumentCaptor.forClass(Attempt.class);
        verify(attemptRepository).save(captor.capture());
        Attempt saved = captor.getValue();
        assertFalse(saved.isCorrect());
        assertEquals(Set.of(1L, 3L), saved.getCitedEvidenceIds());
        assertEquals(INNOCENT, saved.getAccused().getId());
        assertNotNull(saved.getCreatedAt());
        assertNull(saved.getPointsEarned());
    }

    @Test
    void correctAccusation_isSavedWithItsPoints() {
        service.accuse(CASE_ID, "player", accuse(CULPRIT, 1L, 2L));

        ArgumentCaptor<Attempt> captor = ArgumentCaptor.forClass(Attempt.class);
        verify(attemptRepository).save(captor.capture());
        assertTrue(captor.getValue().isCorrect());
        assertEquals(20, captor.getValue().getPointsEarned());
    }

    // ---- my-status ----

    /** Gives the player a correct attempt on the case, worth the given points. */
    private void solvedWith(int points) {
        Attempt correct = new Attempt();
        correct.setCorrect(true);
        correct.setPointsEarned(points);
        when(attemptRepository.findFirstByUserIdAndCaseFileIdAndCorrectTrue(10L, CASE_ID))
                .thenReturn(Optional.of(correct));
    }

    @Test
    void myStatus_freshPlayer() {
        assertEquals(new MyStatusResponse(0, 3, false, false, null), service.myStatus(CASE_ID, "player"));
    }

    @Test
    void myStatus_midWay() {
        alreadyUsed(2);

        assertEquals(new MyStatusResponse(2, 1, false, false, null), service.myStatus(CASE_ID, "player"));
    }

    @Test
    void myStatus_locked() {
        alreadyUsed(3);

        assertEquals(new MyStatusResponse(3, 0, false, true, null), service.myStatus(CASE_ID, "player"));
    }

    @Test
    void myStatus_solvedOnLastAttempt_isNotLocked() {
        alreadyUsed(3);
        solvedWith(10);

        assertEquals(new MyStatusResponse(3, 0, true, false, 10), service.myStatus(CASE_ID, "player"));
    }

    @Test
    void myStatus_notSolved_pointsEarnedIsNull() {
        alreadyUsed(2);   // only wrong attempts

        assertNull(service.myStatus(CASE_ID, "player").pointsEarned());
    }

    @Test
    void myStatus_solved_carriesThePointsOfTheCorrectAttempt() {
        alreadyUsed(1);
        solvedWith(20);

        MyStatusResponse status = service.myStatus(CASE_ID, "player");

        assertTrue(status.solved());
        assertEquals(20, status.pointsEarned());
    }

    // ---- my-solution ----

    @Test
    void mySolution_solver_getsTheVerdict() {
        alreadyUsed(2);
        solvedWith(15);

        MySolutionResponse r = service.mySolution(CASE_ID, "player");

        assertEquals(15, r.pointsEarned());
        assertEquals(2, r.attemptsUsed());
        assertEquals("The ledger proves it.", r.explanation());
        assertEquals(Set.of(1L, 2L), r.keyEvidenceIds());
    }

    @Test
    void mySolution_userWhoNeverPlayed_403() {
        AccusationRefusedException ex = assertThrows(AccusationRefusedException.class,
                () -> service.mySolution(CASE_ID, "player"));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
        assertFalse(ex.getMessage().contains("ledger"));
    }

    @Test
    void mySolution_onlyWrongAttempts_403() {
        alreadyUsed(2);   // two attempts, none correct

        AccusationRefusedException ex = assertThrows(AccusationRefusedException.class,
                () -> service.mySolution(CASE_ID, "player"));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
    }

    @Test
    void mySolution_lockedUser_403_andTheSolutionIsNeverRead() {
        alreadyUsed(3);   // three wrong attempts

        AccusationRefusedException ex = assertThrows(AccusationRefusedException.class,
                () -> service.mySolution(CASE_ID, "player"));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
        verify(solutionRepository, never()).findByCaseFileId(any());
    }

    @Test
    void mySolution_theAuthor_403_andTheSolutionIsNeverRead() {
        // The author cannot solve their own case, so they never have a correct attempt:
        // same 403 as anyone else, and the hidden solution is not even loaded.
        when(userRepository.findByUsername("writer")).thenReturn(Optional.of(user("writer", 5L)));

        AccusationRefusedException ex = assertThrows(AccusationRefusedException.class,
                () -> service.mySolution(CASE_ID, "writer"));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
        assertFalse(ex.getMessage().contains("ledger"));   // the explanation text does not leak in the message
        verify(solutionRepository, never()).findByCaseFileId(any());
    }

    @Test
    void mySolution_unknownCase_404() {
        when(caseRepository.existsById(99L)).thenReturn(false);

        assertThrows(ResourceNotFoundException.class, () -> service.mySolution(99L, "player"));
    }

    @Test
    void myStatus_unknownCase_404() {
        when(caseRepository.existsById(99L)).thenReturn(false);

        assertThrows(ResourceNotFoundException.class, () -> service.myStatus(99L, "player"));
    }
}
