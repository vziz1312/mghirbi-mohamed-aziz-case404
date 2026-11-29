package com.case404.api.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;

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

import com.case404.api.dto.FlagRequest;
import com.case404.api.dto.FlagResponse;
import com.case404.api.dto.MyFlagsResponse;
import com.case404.api.exception.AccusationRefusedException;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.model.AppUser;
import com.case404.api.model.CaseFile;
import com.case404.api.model.ContradictionFlag;
import com.case404.api.model.Evidence;
import com.case404.api.model.Statement;
import com.case404.api.model.Suspect;
import com.case404.api.repository.AttemptRepository;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.ContradictionFlagRepository;
import com.case404.api.repository.EvidenceRepository;
import com.case404.api.repository.StatementContradictionRepository;
import com.case404.api.repository.StatementRepository;
import com.case404.api.repository.UserRepository;

/**
 * Flag rules, with every repository mocked.
 * Fixture: case 1 (author "writer"), player "player". Statements 7 and 8 and evidence 4 and 5 belong
 * to the case; statement 70 and evidence 90 belong to case 2. The only real contradiction is (7, 4).
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ContradictionFlagServiceTest {

    private static final Long CASE_ID = 1L;
    private static final Long USER_ID = 10L;

    @Mock CaseFileRepository caseRepository;
    @Mock UserRepository userRepository;
    @Mock StatementRepository statementRepository;
    @Mock EvidenceRepository evidenceRepository;
    @Mock StatementContradictionRepository contradictionRepository;
    @Mock ContradictionFlagRepository flagRepository;
    @Mock AttemptRepository attemptRepository;

    @InjectMocks ContradictionFlagService service;

    private CaseFile caseFile;
    private AppUser player;

    @BeforeEach
    void setUp() {
        AppUser writer = user("writer", 5L);
        player = user("player", USER_ID);

        caseFile = new CaseFile();
        ReflectionTestUtils.setField(caseFile, "id", CASE_ID);
        caseFile.setAuthor(writer);
        CaseFile otherCase = new CaseFile();
        ReflectionTestUtils.setField(otherCase, "id", 2L);

        Suspect suspect = new Suspect();
        suspect.setCaseFile(caseFile);
        Suspect foreignSuspect = new Suspect();
        foreignSuspect.setCaseFile(otherCase);

        when(userRepository.findByUsername("player")).thenReturn(Optional.of(player));
        when(userRepository.findByUsername("writer")).thenReturn(Optional.of(writer));
        when(caseRepository.findById(CASE_ID)).thenReturn(Optional.of(caseFile));
        when(caseRepository.existsById(CASE_ID)).thenReturn(true);
        when(statementRepository.findById(7L)).thenReturn(Optional.of(statement(7L, suspect)));
        when(statementRepository.findById(8L)).thenReturn(Optional.of(statement(8L, suspect)));
        when(statementRepository.findById(70L)).thenReturn(Optional.of(statement(70L, foreignSuspect)));
        when(evidenceRepository.findById(4L)).thenReturn(Optional.of(evidence(4L, caseFile)));
        when(evidenceRepository.findById(5L)).thenReturn(Optional.of(evidence(5L, caseFile)));
        when(evidenceRepository.findById(90L)).thenReturn(Optional.of(evidence(90L, otherCase)));
        when(contradictionRepository.existsByStatementIdAndEvidenceId(7L, 4L)).thenReturn(true);
        when(attemptRepository.existsByUserIdAndCaseFileIdAndCorrectTrue(USER_ID, CASE_ID)).thenReturn(false);
        when(flagRepository.countByUserIdAndCaseFileIdAndCorrectFalse(USER_ID, CASE_ID)).thenReturn(0L);
        when(flagRepository.findByUserIdAndCaseFileIdAndStatementIdAndEvidenceId(any(), any(), any(), any()))
                .thenReturn(Optional.empty());
    }

    // ---- helpers ----

    private AppUser user(String username, Long id) {
        AppUser u = new AppUser();
        u.setUsername(username);
        ReflectionTestUtils.setField(u, "id", id);
        return u;
    }

    private Statement statement(Long id, Suspect owner) {
        Statement s = new Statement();
        ReflectionTestUtils.setField(s, "id", id);
        s.setSuspect(owner);
        return s;
    }

    private Evidence evidence(Long id, CaseFile owner) {
        Evidence e = new Evidence();
        ReflectionTestUtils.setField(e, "id", id);
        e.setCaseFile(owner);
        return e;
    }

    private ContradictionFlag savedFlag(Long statementId, Long evidenceId, boolean correct) {
        ContradictionFlag f = new ContradictionFlag();
        f.setStatement(statement(statementId, new Suspect()));
        f.setEvidence(evidence(evidenceId, caseFile));
        f.setCorrect(correct);
        return f;
    }

    private void assertRefused(HttpStatus expected, FlagRequest request, String username) {
        AccusationRefusedException ex = assertThrows(AccusationRefusedException.class,
                () -> service.flag(CASE_ID, username, request));
        assertEquals(expected, ex.getStatus());
        verify(flagRepository, never()).save(any());
    }

    // ---- errors ----

    @Test
    void flag_unknownCase_isNotFound() {
        when(caseRepository.findById(99L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.flag(99L, "player", new FlagRequest(7L, 4L)));
        verify(flagRepository, never()).save(any());
    }

    @Test
    void flag_byTheAuthor_isForbidden() {
        assertRefused(HttpStatus.FORBIDDEN, new FlagRequest(7L, 4L), "writer");
    }

    @Test
    void flag_caseAlreadySolvedByTheUser_isConflict() {
        when(attemptRepository.existsByUserIdAndCaseFileIdAndCorrectTrue(USER_ID, CASE_ID)).thenReturn(true);

        assertRefused(HttpStatus.CONFLICT, new FlagRequest(7L, 4L), "player");
    }

    @Test
    void flag_afterFiveWrongFlags_isConflict() {
        when(flagRepository.countByUserIdAndCaseFileIdAndCorrectFalse(USER_ID, CASE_ID)).thenReturn(5L);

        assertRefused(HttpStatus.CONFLICT, new FlagRequest(7L, 4L), "player");
    }

    @Test
    void flag_statementFromAnotherCase_isBadRequest() {
        assertRefused(HttpStatus.BAD_REQUEST, new FlagRequest(70L, 4L), "player");
    }

    @Test
    void flag_evidenceFromAnotherCase_isBadRequest() {
        assertRefused(HttpStatus.BAD_REQUEST, new FlagRequest(7L, 90L), "player");
    }

    @Test
    void flag_unknownStatement_isBadRequest() {
        assertRefused(HttpStatus.BAD_REQUEST, new FlagRequest(404L, 4L), "player");
    }

    @Test
    void flag_unknownEvidence_isBadRequest() {
        assertRefused(HttpStatus.BAD_REQUEST, new FlagRequest(7L, 404L), "player");
    }

    // ---- order of the checks ----

    @Test
    void order_authorIsCheckedBeforeSolved() {
        when(attemptRepository.existsByUserIdAndCaseFileIdAndCorrectTrue(5L, CASE_ID)).thenReturn(true);

        assertRefused(HttpStatus.FORBIDDEN, new FlagRequest(7L, 4L), "writer");
    }

    @Test
    void order_solvedIsCheckedBeforeTheLimit() {
        when(attemptRepository.existsByUserIdAndCaseFileIdAndCorrectTrue(USER_ID, CASE_ID)).thenReturn(true);
        when(flagRepository.countByUserIdAndCaseFileIdAndCorrectFalse(USER_ID, CASE_ID)).thenReturn(5L);

        assertRefused(HttpStatus.CONFLICT, new FlagRequest(70L, 90L), "player");
    }

    @Test
    void order_limitIsCheckedBeforeTheReferences() {
        when(flagRepository.countByUserIdAndCaseFileIdAndCorrectFalse(USER_ID, CASE_ID)).thenReturn(5L);

        // Would be a 400, but the 409 comes first
        assertRefused(HttpStatus.CONFLICT, new FlagRequest(70L, 90L), "player");
    }

    // ---- answers ----

    @Test
    void flag_realContradiction_isCorrectAndKeepsAllFlags() {
        FlagResponse response = service.flag(CASE_ID, "player", new FlagRequest(7L, 4L));

        assertTrue(response.correct());
        assertEquals(5, response.wrongFlagsLeft());
        ArgumentCaptor<ContradictionFlag> saved = ArgumentCaptor.forClass(ContradictionFlag.class);
        verify(flagRepository).save(saved.capture());
        assertTrue(saved.getValue().isCorrect());
        assertEquals(7L, saved.getValue().getStatement().getId());
        assertEquals(4L, saved.getValue().getEvidence().getId());
    }

    @Test
    void flag_notAContradiction_isWrongAndUsesOneFlag() {
        FlagResponse response = service.flag(CASE_ID, "player", new FlagRequest(8L, 5L));

        assertFalse(response.correct());
        assertEquals(4, response.wrongFlagsLeft());
        ArgumentCaptor<ContradictionFlag> saved = ArgumentCaptor.forClass(ContradictionFlag.class);
        verify(flagRepository).save(saved.capture());
        assertFalse(saved.getValue().isCorrect());
    }

    @Test
    void flag_fifthWrongFlag_leavesZeroAndTheSixthIsRefused() {
        when(flagRepository.countByUserIdAndCaseFileIdAndCorrectFalse(USER_ID, CASE_ID)).thenReturn(4L);

        FlagResponse fifth = service.flag(CASE_ID, "player", new FlagRequest(8L, 5L));
        assertFalse(fifth.correct());
        assertEquals(0, fifth.wrongFlagsLeft());

        when(flagRepository.countByUserIdAndCaseFileIdAndCorrectFalse(USER_ID, CASE_ID)).thenReturn(5L);
        assertThrows(AccusationRefusedException.class,
                () -> service.flag(CASE_ID, "player", new FlagRequest(8L, 4L)));
    }

    @Test
    void flag_correctFlagsDoNotCountTowardsTheLimit() {
        // The count query only counts correct=false rows, so a player with 4 wrong flags can still find a pair
        when(flagRepository.countByUserIdAndCaseFileIdAndCorrectFalse(USER_ID, CASE_ID)).thenReturn(4L);

        FlagResponse response = service.flag(CASE_ID, "player", new FlagRequest(7L, 4L));

        assertTrue(response.correct());
        assertEquals(1, response.wrongFlagsLeft());
    }

    // ---- repeat rule ----

    @Test
    void repeat_foundPair_isCorrectAgainAndNothingIsSaved() {
        when(flagRepository.findByUserIdAndCaseFileIdAndStatementIdAndEvidenceId(USER_ID, CASE_ID, 7L, 4L))
                .thenReturn(Optional.of(savedFlag(7L, 4L, true)));

        FlagResponse response = service.flag(CASE_ID, "player", new FlagRequest(7L, 4L));

        assertTrue(response.correct());
        verify(flagRepository, never()).save(any());
    }

    @Test
    void repeat_wrongPair_isWrongAgainWithoutChargingAnotherFlag() {
        when(flagRepository.countByUserIdAndCaseFileIdAndCorrectFalse(USER_ID, CASE_ID)).thenReturn(2L);
        when(flagRepository.findByUserIdAndCaseFileIdAndStatementIdAndEvidenceId(USER_ID, CASE_ID, 8L, 5L))
                .thenReturn(Optional.of(savedFlag(8L, 5L, false)));

        FlagResponse response = service.flag(CASE_ID, "player", new FlagRequest(8L, 5L));

        assertFalse(response.correct());
        assertEquals(3, response.wrongFlagsLeft());   // 5 - 2 already used: unchanged by the repeat
        verify(flagRepository, never()).save(any());
    }

    // ---- no author ----

    @Test
    void flag_caseWithoutAuthor_isPlayable() {
        caseFile.setAuthor(null);

        assertTrue(service.flag(CASE_ID, "player", new FlagRequest(7L, 4L)).correct());
    }

    // ---- my-flags ----

    @Test
    void myFlags_returnsOnlyTheCorrectPairsAndTheFlagsLeft() {
        when(flagRepository.findByUserIdAndCaseFileIdAndCorrectTrueOrderByCreatedAt(USER_ID, CASE_ID))
                .thenReturn(List.of(savedFlag(7L, 4L, true)));
        when(flagRepository.countByUserIdAndCaseFileIdAndCorrectFalse(USER_ID, CASE_ID)).thenReturn(3L);

        MyFlagsResponse response = service.myFlags(CASE_ID, "player");

        assertEquals(List.of(new MyFlagsResponse.FoundPair(7L, 4L)), response.found());
        assertEquals(2, response.wrongFlagsLeft());
    }

    @Test
    void myFlags_nothingFoundYet_isAnEmptyListWithAllFlags() {
        MyFlagsResponse response = service.myFlags(CASE_ID, "player");

        assertTrue(response.found().isEmpty());
        assertEquals(5, response.wrongFlagsLeft());
    }

    @Test
    void myFlags_unknownCase_isNotFound() {
        when(caseRepository.existsById(99L)).thenReturn(false);

        assertThrows(ResourceNotFoundException.class, () -> service.myFlags(99L, "player"));
    }
}
