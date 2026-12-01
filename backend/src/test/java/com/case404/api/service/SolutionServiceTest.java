package com.case404.api.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import com.case404.api.dto.SolutionRequest;
import com.case404.api.dto.SolutionResponse;
import com.case404.api.exception.AccusationRefusedException;
import com.case404.api.exception.NotCaseOwnerException;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.model.AppUser;
import com.case404.api.model.CaseFile;
import com.case404.api.model.CaseSolution;
import com.case404.api.model.Evidence;
import com.case404.api.model.Role;
import com.case404.api.model.Suspect;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.CaseSolutionRepository;
import com.case404.api.repository.EvidenceRepository;
import com.case404.api.repository.SuspectRepository;
import com.case404.api.repository.UserRepository;

/**
 * The solution editor: only the author (or an ADMIN) reads or writes it, and every id must belong
 * to THIS case. The repositories are mocks; CaseOwnership is the real class.
 * Entities have no id setter, so ids are set by reflection (as the database would).
 */
@ExtendWith(MockitoExtension.class)
class SolutionServiceTest {

    private static final long CASE_ID = 7L;
    private static final long OTHER_CASE_ID = 8L;

    @Mock
    private CaseFileRepository cases;
    @Mock
    private SuspectRepository suspects;
    @Mock
    private EvidenceRepository evidence;
    @Mock
    private CaseSolutionRepository solutions;
    @Mock
    private UserRepository userRepository;

    private SolutionService service;

    @BeforeEach
    void setUp() {
        service = new SolutionService(cases, suspects, evidence, solutions, new CaseOwnership(userRepository));
    }

    // ---- helpers ----

    /** A user object only (no stub): enough for an AUTHOR, whose name is read from the case itself. */
    private AppUser author(String username) {
        AppUser u = new AppUser();
        u.setUsername(username);
        u.setEmail(username + "@example.com");
        u.setPasswordHash("hash-of-" + username);
        u.setRole(Role.USER);
        return u;
    }

    /** The user doing the request: CaseOwnership looks THIS one up, as the JWT filter would have. */
    private AppUser known(String username, Role role) {
        AppUser u = author(username);
        u.setRole(role);
        when(userRepository.findByUsername(username)).thenReturn(Optional.of(u));
        return u;
    }

    private CaseFile caseWithId(long id, AppUser author) {
        CaseFile c = new CaseFile();
        ReflectionTestUtils.setField(c, "id", id);
        c.setCode("00" + id);
        c.setAuthor(author);
        return c;
    }

    private Suspect suspectIn(CaseFile c, long id) {
        Suspect s = new Suspect();
        ReflectionTestUtils.setField(s, "id", id);
        s.setCaseFile(c);
        c.getSuspects().add(s);
        return s;
    }

    private Evidence evidenceIn(CaseFile c, long id) {
        Evidence e = new Evidence();
        ReflectionTestUtils.setField(e, "id", id);
        e.setCaseFile(c);
        c.getEvidence().add(e);
        return e;
    }

    private SolutionRequest request(long culprit, Set<Long> keys, String explanation) {
        return new SolutionRequest(culprit, keys, explanation);
    }

    // ---- GET ----

    @Test
    void get_unknownCase_is404_beforeAnyOwnershipCheck() {
        when(cases.findById(CASE_ID)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.get(CASE_ID, "alice"));

        verifyNoInteractions(userRepository, solutions);
    }

    @Test
    void get_nonAuthor_is403_andTheSolutionIsNeverRead() {
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(caseWithId(CASE_ID, author("alice"))));
        known("mallory", Role.USER);

        assertThrows(NotCaseOwnerException.class, () -> service.get(CASE_ID, "mallory"));

        verify(solutions, never()).findByCaseFileId(any());
    }

    @Test
    void get_caseWithNoAuthor_isAdminOnly() {
        known("alice", Role.USER);
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(caseWithId(CASE_ID, null)));

        assertThrows(NotCaseOwnerException.class, () -> service.get(CASE_ID, "alice"));
    }

    @Test
    void get_adminCanReadSomeoneElsesDraft() {
        known("root", Role.ADMIN);
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(caseWithId(CASE_ID, author("alice"))));
        when(solutions.findByCaseFileId(CASE_ID)).thenReturn(Optional.empty());

        SolutionResponse response = service.get(CASE_ID, "root");

        assertNull(response.culpritSuspectId());
    }

    @Test
    void get_noSolutionYet_returnsAnEmptyDraft_withTheChecklist() {
        AppUser alice = known("alice", Role.USER);
        CaseFile c = caseWithId(CASE_ID, alice);
        suspectIn(c, 1L);   // 1 suspect, 0 evidence: two things are still missing
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(c));
        when(solutions.findByCaseFileId(CASE_ID)).thenReturn(Optional.empty());

        SolutionResponse response = service.get(CASE_ID, "alice");

        assertNull(response.culpritSuspectId());
        assertNull(response.explanation());
        assertTrue(response.keyEvidenceIds().isEmpty());
        assertFalse(response.playable());
        assertEquals(List.of("At least 2 suspects (1 on file)",
                "At least 2 evidence items (0 on file)", "Solution saved"), response.missing());
    }

    @Test
    void get_savedSolutionWithEnoughContent_isPlayable() {
        AppUser alice = known("alice", Role.USER);
        CaseFile c = caseWithId(CASE_ID, alice);
        Suspect culprit = suspectIn(c, 1L);
        suspectIn(c, 2L);
        evidenceIn(c, 10L);
        evidenceIn(c, 11L);
        CaseSolution saved = new CaseSolution();
        saved.setCaseFile(c);
        saved.setCulprit(culprit);
        saved.replaceKeyEvidence(Set.of(10L));
        saved.setExplanation("Because.");
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(c));
        when(solutions.findByCaseFileId(CASE_ID)).thenReturn(Optional.of(saved));

        SolutionResponse response = service.get(CASE_ID, "alice");

        assertEquals(1L, response.culpritSuspectId());
        assertEquals(Set.of(10L), response.keyEvidenceIds());
        assertEquals("Because.", response.explanation());
        assertTrue(response.playable());
        assertTrue(response.missing().isEmpty());
    }

    // ---- PUT: who, and in which order ----

    @Test
    void put_unknownCase_is404() {
        when(cases.findById(CASE_ID)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> service.put(CASE_ID, request(1L, Set.of(10L), "x"), "alice"));

        verifyNoInteractions(userRepository, suspects, evidence);
    }

    @Test
    void put_nonAuthor_is403_beforeAnyIdIsChecked_andNothingIsSaved() {
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(caseWithId(CASE_ID, author("alice"))));
        known("mallory", Role.USER);

        assertThrows(NotCaseOwnerException.class,
                () -> service.put(CASE_ID, request(1L, Set.of(10L), "x"), "mallory"));

        // Ids are not even looked up, so a stranger cannot probe which ids exist
        verifyNoInteractions(suspects, evidence);
        verify(solutions, never()).save(any());
    }

    // ---- PUT: ids from another case ----

    @Test
    void put_culpritFromAnotherCase_is400_andNothingIsSaved() {
        AppUser alice = known("alice", Role.USER);
        CaseFile mine = caseWithId(CASE_ID, alice);
        CaseFile other = caseWithId(OTHER_CASE_ID, alice);
        Suspect foreign = suspectIn(other, 99L);
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(mine));
        when(suspects.findById(99L)).thenReturn(Optional.of(foreign));

        AccusationRefusedException ex = assertThrows(AccusationRefusedException.class,
                () -> service.put(CASE_ID, request(99L, Set.of(10L), "x"), "alice"));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        verify(solutions, never()).save(any());
    }

    @Test
    void put_culpritThatDoesNotExist_is400() {
        AppUser alice = known("alice", Role.USER);
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(caseWithId(CASE_ID, alice)));
        when(suspects.findById(404L)).thenReturn(Optional.empty());

        AccusationRefusedException ex = assertThrows(AccusationRefusedException.class,
                () -> service.put(CASE_ID, request(404L, Set.of(10L), "x"), "alice"));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
    }

    @Test
    void put_keyEvidenceFromAnotherCase_is400_andNothingIsSaved() {
        AppUser alice = known("alice", Role.USER);
        CaseFile mine = caseWithId(CASE_ID, alice);
        CaseFile other = caseWithId(OTHER_CASE_ID, alice);
        Suspect culprit = suspectIn(mine, 1L);
        Evidence mineE = evidenceIn(mine, 10L);
        Evidence foreignE = evidenceIn(other, 20L);
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(mine));
        when(suspects.findById(1L)).thenReturn(Optional.of(culprit));
        when(evidence.findAllById(Set.of(10L, 20L))).thenReturn(List.of(mineE, foreignE));

        AccusationRefusedException ex = assertThrows(AccusationRefusedException.class,
                () -> service.put(CASE_ID, request(1L, Set.of(10L, 20L), "x"), "alice"));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        verify(solutions, never()).save(any());
    }

    @Test
    void put_keyEvidenceThatDoesNotExist_is400() {
        AppUser alice = known("alice", Role.USER);
        CaseFile mine = caseWithId(CASE_ID, alice);
        Suspect culprit = suspectIn(mine, 1L);
        Evidence mineE = evidenceIn(mine, 10L);
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(mine));
        when(suspects.findById(1L)).thenReturn(Optional.of(culprit));
        // id 555 does not exist: the repository returns only the item it found
        when(evidence.findAllById(Set.of(10L, 555L))).thenReturn(List.of(mineE));

        AccusationRefusedException ex = assertThrows(AccusationRefusedException.class,
                () -> service.put(CASE_ID, request(1L, Set.of(10L, 555L), "x"), "alice"));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
    }

    // ---- PUT: saving ----

    @Test
    void put_firstTime_createsTheSolution_andStripsTheExplanation() {
        AppUser alice = known("alice", Role.USER);
        CaseFile c = caseWithId(CASE_ID, alice);
        Suspect culprit = suspectIn(c, 1L);
        suspectIn(c, 2L);
        Evidence e10 = evidenceIn(c, 10L);
        Evidence e11 = evidenceIn(c, 11L);
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(c));
        when(suspects.findById(1L)).thenReturn(Optional.of(culprit));
        when(evidence.findAllById(Set.of(10L, 11L))).thenReturn(List.of(e10, e11));
        when(solutions.findByCaseFileId(CASE_ID)).thenReturn(Optional.empty());
        when(solutions.save(any(CaseSolution.class))).thenAnswer(inv -> inv.getArgument(0));

        SolutionResponse response = service.put(CASE_ID,
                request(1L, Set.of(10L, 11L), "  Her key tag opened the door.  \n"), "alice");

        ArgumentCaptor<CaseSolution> saved = ArgumentCaptor.forClass(CaseSolution.class);
        verify(solutions).save(saved.capture());
        assertSame(c, saved.getValue().getCaseFile());
        assertSame(culprit, saved.getValue().getCulprit());
        assertEquals(Set.of(10L, 11L), saved.getValue().getKeyEvidenceIds());
        assertEquals("Her key tag opened the door.", saved.getValue().getExplanation());
        assertEquals(1L, response.culpritSuspectId());
        assertTrue(response.playable());   // 2 suspects + 2 evidence + the solution just saved
    }

    @Test
    void put_again_replacesTheExistingSolution_insteadOfAddingASecondOne() {
        AppUser alice = known("alice", Role.USER);
        CaseFile c = caseWithId(CASE_ID, alice);
        Suspect oldCulprit = suspectIn(c, 1L);
        Suspect newCulprit = suspectIn(c, 2L);
        evidenceIn(c, 10L);
        Evidence e11 = evidenceIn(c, 11L);
        CaseSolution existing = new CaseSolution();
        existing.setCaseFile(c);
        existing.setCulprit(oldCulprit);
        existing.replaceKeyEvidence(Set.of(10L));
        existing.setExplanation("Old theory.");
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(c));
        when(suspects.findById(2L)).thenReturn(Optional.of(newCulprit));
        when(evidence.findAllById(Set.of(11L))).thenReturn(List.of(e11));
        when(solutions.findByCaseFileId(CASE_ID)).thenReturn(Optional.of(existing));
        when(solutions.save(any(CaseSolution.class))).thenAnswer(inv -> inv.getArgument(0));

        service.put(CASE_ID, request(2L, Set.of(11L), "New theory."), "alice");

        ArgumentCaptor<CaseSolution> saved = ArgumentCaptor.forClass(CaseSolution.class);
        verify(solutions).save(saved.capture());
        assertSame(existing, saved.getValue());                          // same row, not a new one
        assertSame(newCulprit, existing.getCulprit());
        assertEquals(Set.of(11L), existing.getKeyEvidenceIds());         // the old key evidence is gone
        assertEquals("New theory.", existing.getExplanation());
    }

    @Test
    void put_adminCanDefineTheSolutionOfSomeoneElsesCase() {
        known("root", Role.ADMIN);
        CaseFile c = caseWithId(CASE_ID, author("alice"));
        Suspect culprit = suspectIn(c, 1L);
        Evidence e10 = evidenceIn(c, 10L);
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(c));
        when(suspects.findById(1L)).thenReturn(Optional.of(culprit));
        when(evidence.findAllById(Set.of(10L))).thenReturn(List.of(e10));
        when(solutions.findByCaseFileId(CASE_ID)).thenReturn(Optional.empty());
        when(solutions.save(any(CaseSolution.class))).thenAnswer(inv -> inv.getArgument(0));

        SolutionResponse response = service.put(CASE_ID, request(1L, Set.of(10L), "Admin edit."), "root");

        assertEquals(1L, response.culpritSuspectId());
    }
}
