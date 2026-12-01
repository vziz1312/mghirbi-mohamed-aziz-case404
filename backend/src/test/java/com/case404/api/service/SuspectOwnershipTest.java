package com.case404.api.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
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
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import com.case404.api.dto.SuspectRequest;
import com.case404.api.dto.StatementResponse;
import com.case404.api.dto.SuspectResponse;
import com.case404.api.exception.NotCaseOwnerException;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.exception.SolutionPartInUseException;
import com.case404.api.model.AppUser;
import com.case404.api.model.CaseFile;
import com.case404.api.model.CaseSolution;
import com.case404.api.model.Role;
import com.case404.api.model.Statement;
import com.case404.api.model.Suspect;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.CaseSolutionRepository;
import com.case404.api.repository.SuspectRepository;
import com.case404.api.repository.UserRepository;

/**
 * Ownership rules for suspects: only the author of the case or an ADMIN can add, change or delete
 * its suspects. The three repositories are mocks; CaseOwnership is the real class.
 */
@ExtendWith(MockitoExtension.class)
class SuspectOwnershipTest {

    @Mock
    private SuspectRepository suspects;

    @Mock
    private CaseFileRepository cases;

    @Mock
    private UserRepository userRepository;

    @Mock
    private CaseSolutionRepository solutions;

    private SuspectService service;

    @BeforeEach
    void setUp() {
        service = new SuspectService(suspects, cases, solutions, new CaseOwnership(userRepository));
    }

    // ---- helpers ----

    private AppUser user(String username, Role role) {
        AppUser u = new AppUser();
        u.setUsername(username);
        u.setEmail(username + "@example.com");
        u.setPasswordHash("hash-of-" + username);
        u.setRole(role);
        return u;
    }

    /** Makes the mocked UserRepository know this user, as the JWT filter would have. */
    private AppUser known(String username, Role role) {
        AppUser u = user(username, role);
        when(userRepository.findByUsername(username)).thenReturn(Optional.of(u));
        return u;
    }

    private CaseFile caseBy(AppUser author) {
        CaseFile c = new CaseFile();
        c.setCode("002");
        c.setTitle("The Missing Ledger");
        c.setAuthor(author);
        return c;
    }

    private Suspect suspectIn(CaseFile caseFile) {
        Suspect s = new Suspect();
        s.setCaseFile(caseFile);
        s.setName("Elena Vale");
        s.setRole("Assistant");
        return s;
    }

    private SuspectRequest request(Long caseId) {
        return new SuspectRequest(caseId, "Victor Hale", "Business Partner", 45,
                "Co-owner of the firm", "Quiet, precise.", "I was at home all evening.");
    }

    // ---- create ----

    @Test
    void create_succeeds_forTheAuthor() {
        AppUser alice = known("alice", Role.USER);
        when(cases.findById(5L)).thenReturn(Optional.of(caseBy(alice)));
        when(suspects.save(any(Suspect.class))).thenAnswer(call -> call.getArgument(0));

        SuspectResponse created = service.create(request(5L), "alice");

        assertEquals("Victor Hale", created.name());
        verify(suspects).save(any(Suspect.class));
    }

    @Test
    void create_throwsForbidden_forANonAuthor() {
        when(cases.findById(5L)).thenReturn(Optional.of(caseBy(user("alice", Role.USER))));
        known("bob", Role.USER);

        assertThrows(NotCaseOwnerException.class, () -> service.create(request(5L), "bob"));
        verify(suspects, never()).save(any(Suspect.class));
    }

    @Test
    void create_succeeds_forAnAdmin() {
        when(cases.findById(5L)).thenReturn(Optional.of(caseBy(user("alice", Role.USER))));
        known("root", Role.ADMIN);
        when(suspects.save(any(Suspect.class))).thenAnswer(call -> call.getArgument(0));

        service.create(request(5L), "root");

        verify(suspects).save(any(Suspect.class));
    }

    @Test
    void create_inACaseWithoutAuthor_isForbiddenForAUser() {
        when(cases.findById(5L)).thenReturn(Optional.of(caseBy(null)));
        known("bob", Role.USER);

        assertThrows(NotCaseOwnerException.class, () -> service.create(request(5L), "bob"));
        verify(suspects, never()).save(any(Suspect.class));
    }

    @Test
    void create_inACaseWithoutAuthor_succeedsForAnAdmin() {
        when(cases.findById(5L)).thenReturn(Optional.of(caseBy(null)));
        known("root", Role.ADMIN);
        when(suspects.save(any(Suspect.class))).thenAnswer(call -> call.getArgument(0));

        service.create(request(5L), "root");

        verify(suspects).save(any(Suspect.class));
    }

    @Test
    void create_throwsNotFound_beforeAnyOwnershipCheck() {
        when(cases.findById(99L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.create(request(99L), "bob"));
        verifyNoInteractions(userRepository);   // 404 comes before the 403 rule
        verify(suspects, never()).save(any(Suspect.class));
    }

    // ---- update ----

    @Test
    void update_succeeds_forTheAuthor() {
        AppUser alice = known("alice", Role.USER);
        when(suspects.findById(5L)).thenReturn(Optional.of(suspectIn(caseBy(alice))));
        when(suspects.save(any(Suspect.class))).thenAnswer(call -> call.getArgument(0));

        SuspectResponse updated = service.update(5L, request(1L), "alice");

        assertEquals("Victor Hale", updated.name());
    }

    @Test
    void update_throwsForbidden_forANonAuthor() {
        when(suspects.findById(5L)).thenReturn(Optional.of(suspectIn(caseBy(user("alice", Role.USER)))));
        known("bob", Role.USER);

        assertThrows(NotCaseOwnerException.class, () -> service.update(5L, request(1L), "bob"));
        verify(suspects, never()).save(any(Suspect.class));
    }

    @Test
    void update_succeeds_forAnAdmin() {
        when(suspects.findById(5L)).thenReturn(Optional.of(suspectIn(caseBy(user("alice", Role.USER)))));
        known("root", Role.ADMIN);
        when(suspects.save(any(Suspect.class))).thenAnswer(call -> call.getArgument(0));

        service.update(5L, request(1L), "root");

        verify(suspects).save(any(Suspect.class));
    }

    @Test
    void update_inACaseWithoutAuthor_isForbiddenForAUser() {
        when(suspects.findById(5L)).thenReturn(Optional.of(suspectIn(caseBy(null))));
        known("bob", Role.USER);

        assertThrows(NotCaseOwnerException.class, () -> service.update(5L, request(1L), "bob"));
        verify(suspects, never()).save(any(Suspect.class));
    }

    @Test
    void update_inACaseWithoutAuthor_succeedsForAnAdmin() {
        when(suspects.findById(5L)).thenReturn(Optional.of(suspectIn(caseBy(null))));
        known("root", Role.ADMIN);
        when(suspects.save(any(Suspect.class))).thenAnswer(call -> call.getArgument(0));

        service.update(5L, request(1L), "root");

        verify(suspects).save(any(Suspect.class));
    }

    @Test
    void update_throwsNotFound_beforeAnyOwnershipCheck() {
        when(suspects.findById(99L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.update(99L, request(1L), "bob"));
        verifyNoInteractions(userRepository);   // 404 comes before the 403 rule
        verify(suspects, never()).save(any(Suspect.class));
    }

    @Test
    void update_cannotBeHijacked_byTheCaseIdOfTheBody() {
        // The suspect is in alice's case. bob sends the id of a case he owns in the body.
        when(suspects.findById(5L)).thenReturn(Optional.of(suspectIn(caseBy(user("alice", Role.USER)))));
        known("bob", Role.USER);

        assertThrows(NotCaseOwnerException.class, () -> service.update(5L, request(7L), "bob"));
        verifyNoInteractions(cases);   // the caseId of the body is never even looked up
        verify(suspects, never()).save(any(Suspect.class));
    }

    @Test
    void update_keepsTheOriginalCase_whateverTheBodySays() {
        AppUser alice = known("alice", Role.USER);
        CaseFile original = caseBy(alice);
        when(suspects.findById(5L)).thenReturn(Optional.of(suspectIn(original)));
        when(suspects.save(any(Suspect.class))).thenAnswer(call -> call.getArgument(0));

        service.update(5L, request(7L), "alice");   // the body points to another case

        verifyNoInteractions(cases);
        // the saved suspect is still in the original case
        org.mockito.ArgumentCaptor<Suspect> saved = org.mockito.ArgumentCaptor.forClass(Suspect.class);
        verify(suspects).save(saved.capture());
        assertSame(original, saved.getValue().getCaseFile());
    }

    // ---- delete ----

    @Test
    void delete_succeeds_forTheAuthor() {
        AppUser alice = known("alice", Role.USER);
        Suspect suspect = suspectIn(caseBy(alice));
        when(suspects.findById(5L)).thenReturn(Optional.of(suspect));

        service.delete(5L, "alice");

        verify(suspects).delete(suspect);
    }

    @Test
    void delete_throwsForbidden_forANonAuthor() {
        when(suspects.findById(5L)).thenReturn(Optional.of(suspectIn(caseBy(user("alice", Role.USER)))));
        known("bob", Role.USER);

        assertThrows(NotCaseOwnerException.class, () -> service.delete(5L, "bob"));
        verify(suspects, never()).delete(any(Suspect.class));
    }

    @Test
    void delete_succeeds_forAnAdmin() {
        Suspect suspect = suspectIn(caseBy(user("alice", Role.USER)));
        when(suspects.findById(5L)).thenReturn(Optional.of(suspect));
        known("root", Role.ADMIN);

        service.delete(5L, "root");

        verify(suspects).delete(suspect);
    }

    @Test
    void delete_inACaseWithoutAuthor_isForbiddenForAUser() {
        when(suspects.findById(5L)).thenReturn(Optional.of(suspectIn(caseBy(null))));
        known("bob", Role.USER);

        assertThrows(NotCaseOwnerException.class, () -> service.delete(5L, "bob"));
        verify(suspects, never()).delete(any(Suspect.class));
    }

    @Test
    void delete_inACaseWithoutAuthor_succeedsForAnAdmin() {
        Suspect suspect = suspectIn(caseBy(null));
        when(suspects.findById(5L)).thenReturn(Optional.of(suspect));
        known("root", Role.ADMIN);

        service.delete(5L, "root");

        verify(suspects).delete(suspect);
    }

    @Test
    void delete_throwsNotFound_beforeAnyOwnershipCheck() {
        when(suspects.findById(99L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.delete(99L, "bob"));
        verifyNoInteractions(userRepository);   // 404 comes before the 403 rule
        verify(suspects, never()).delete(any(Suspect.class));
    }

    // ---- the culprit of the solution cannot be deleted ----

    private CaseFile caseWithId(AppUser author, long id) {
        CaseFile c = caseBy(author);
        ReflectionTestUtils.setField(c, "id", id);
        return c;
    }

    private Suspect suspectWithId(CaseFile caseFile, long id) {
        Suspect s = suspectIn(caseFile);
        ReflectionTestUtils.setField(s, "id", id);
        return s;
    }

    /** The saved solution of the case: this suspect did it. */
    private void solutionNamingAsCulprit(CaseFile caseFile, Suspect culprit) {
        CaseSolution solution = new CaseSolution();
        solution.setCaseFile(caseFile);
        solution.setCulprit(culprit);
        solution.replaceKeyEvidence(Set.of(10L));
        solution.setExplanation("Because.");
        when(solutions.findByCaseFileId(caseFile.getId())).thenReturn(Optional.of(solution));
    }

    @Test
    void delete_theCulprit_is409_andNothingIsDeleted() {
        AppUser alice = known("alice", Role.USER);
        CaseFile c = caseWithId(alice, 1L);
        Suspect culprit = suspectWithId(c, 5L);
        when(suspects.findById(5L)).thenReturn(Optional.of(culprit));
        solutionNamingAsCulprit(c, culprit);

        SolutionPartInUseException ex =
                assertThrows(SolutionPartInUseException.class, () -> service.delete(5L, "alice"));

        assertEquals("This suspect is the culprit of the solution. Change the solution first", ex.getMessage());
        verify(suspects, never()).delete(any(Suspect.class));
    }

    @Test
    void delete_anAdmin_alsoGets409ForTheCulprit() {
        known("root", Role.ADMIN);
        CaseFile c = caseWithId(user("alice", Role.USER), 1L);
        Suspect culprit = suspectWithId(c, 5L);
        when(suspects.findById(5L)).thenReturn(Optional.of(culprit));
        solutionNamingAsCulprit(c, culprit);

        assertThrows(SolutionPartInUseException.class, () -> service.delete(5L, "root"));
        verify(suspects, never()).delete(any(Suspect.class));
    }

    @Test
    void delete_aSuspectWhoIsNotTheCulprit_works_evenWhenTheCaseHasASolution() {
        AppUser alice = known("alice", Role.USER);
        CaseFile c = caseWithId(alice, 1L);
        Suspect culprit = suspectWithId(c, 5L);
        Suspect innocent = suspectWithId(c, 6L);
        when(suspects.findById(6L)).thenReturn(Optional.of(innocent));
        solutionNamingAsCulprit(c, culprit);

        service.delete(6L, "alice");

        verify(suspects).delete(innocent);
    }

    @Test
    void delete_aSuspectOfACaseWithNoSolution_works() {
        AppUser alice = known("alice", Role.USER);
        CaseFile c = caseWithId(alice, 1L);
        Suspect suspect = suspectWithId(c, 5L);
        when(suspects.findById(5L)).thenReturn(Optional.of(suspect));
        when(solutions.findByCaseFileId(1L)).thenReturn(Optional.empty());

        service.delete(5L, "alice");

        verify(suspects).delete(suspect);
    }

    @Test
    void delete_theCulprit_byANonAuthor_is403_andTheSolutionIsNeverRead() {
        known("bob", Role.USER);
        CaseFile c = caseWithId(user("alice", Role.USER), 1L);
        when(suspects.findById(5L)).thenReturn(Optional.of(suspectWithId(c, 5L)));

        assertThrows(NotCaseOwnerException.class, () -> service.delete(5L, "bob"));

        // A stranger must not learn who the culprit is from the error they get
        verify(solutions, never()).findByCaseFileId(any());
        verify(suspects, never()).delete(any(Suspect.class));
    }

    @Test
    void update_theCulprit_isStillAllowed() {
        AppUser alice = known("alice", Role.USER);
        CaseFile c = caseWithId(alice, 1L);
        Suspect culprit = suspectWithId(c, 5L);
        when(suspects.findById(5L)).thenReturn(Optional.of(culprit));
        when(suspects.save(any(Suspect.class))).thenAnswer(call -> call.getArgument(0));

        SuspectResponse updated = service.update(5L, request(1L), "alice");

        assertEquals("Victor Hale", updated.name());
        verifyNoInteractions(solutions);   // only deleting is protected
    }

    // ---- testimony: one sentence per line becomes one row per sentence ----

    private SuspectRequest requestWithStatement(Long caseId, String statement) {
        return new SuspectRequest(caseId, "Victor Hale", "Business Partner", 45,
                "Co-owner of the firm", "Quiet, precise.", statement);
    }

    /** A suspect whose testimony already has these sentences as rows with ids 100, 101... */
    private Suspect suspectWithRows(CaseFile caseFile, String... sentences) {
        Suspect s = suspectWithId(caseFile, 5L);
        for (int i = 0; i < sentences.length; i++) {
            Statement row = new Statement();
            ReflectionTestUtils.setField(row, "id", 100L + i);
            row.setSuspect(s);
            row.setPosition(i);
            row.setText(sentences[i]);
            s.getStatements().add(row);
        }
        return s;
    }

    @Test
    void create_buildsOneTestimonyRowPerLine() {
        AppUser alice = known("alice", Role.USER);
        when(cases.findById(5L)).thenReturn(Optional.of(caseBy(alice)));
        when(suspects.save(any(Suspect.class))).thenAnswer(call -> call.getArgument(0));

        SuspectResponse created = service.create(
                requestWithStatement(5L, "I left at ten.\nI went home.\nI slept."), "alice");

        assertEquals(List.of("I left at ten.", "I went home.", "I slept."),
                created.statements().stream().map(StatementResponse::text).toList());
        assertEquals(List.of(0, 1, 2), created.statements().stream().map(StatementResponse::position).toList());
        assertEquals("I left at ten.\nI went home.\nI slept.", created.statement());
    }

    @Test
    void update_syncsTheRows_keepingTheIdsOfTheRowsThatStay() {
        AppUser alice = known("alice", Role.USER);
        CaseFile c = caseWithId(alice, 1L);
        when(suspects.findById(5L)).thenReturn(Optional.of(suspectWithRows(c, "I left at ten.", "I went home.")));
        when(suspects.save(any(Suspect.class))).thenAnswer(call -> call.getArgument(0));

        SuspectResponse updated = service.update(5L,
                requestWithStatement(1L, "I left at nine.\nI went home.\nI slept."), "alice");

        assertEquals(List.of("I left at nine.", "I went home.", "I slept."),
                updated.statements().stream().map(StatementResponse::text).toList());
        // The two rows that existed keep their ids (a flag on them survives); the third is new
        assertEquals(List.of(100L, 101L), updated.statements().stream().map(StatementResponse::id).limit(2).toList());
        assertNull(updated.statements().get(2).id());
    }

    @Test
    void update_withANullStatement_leavesTheTestimonyAlone_butUpdatesTheOtherFields() {
        AppUser alice = known("alice", Role.USER);
        CaseFile c = caseWithId(alice, 1L);
        Suspect s = suspectWithRows(c, "I left at ten.", "I went home.");
        s.setStatement("I left at ten.\nI went home.");
        when(suspects.findById(5L)).thenReturn(Optional.of(s));
        when(suspects.save(any(Suspect.class))).thenAnswer(call -> call.getArgument(0));

        SuspectResponse updated = service.update(5L, requestWithStatement(1L, null), "alice");

        assertEquals("Victor Hale", updated.name());   // the other fields are replaced as before
        assertEquals(List.of(100L, 101L), updated.statements().stream().map(StatementResponse::id).toList());
        assertEquals("I left at ten.\nI went home.", updated.statement());
    }

    @Test
    void update_ofTheCase001Shape_withAnUnchangedText_keepsEveryRow() {
        // One line of text, one row per sentence: what the seeder builds for case 001
        AppUser alice = known("alice", Role.USER);
        CaseFile c = caseWithId(alice, 1L);
        Suspect elena = suspectWithRows(c, "I left at ten.", "I went home.", "I slept.");
        elena.setStatement("I left at ten. I went home. I slept.");
        when(suspects.findById(5L)).thenReturn(Optional.of(elena));
        when(suspects.save(any(Suspect.class))).thenAnswer(call -> call.getArgument(0));

        SuspectResponse updated = service.update(5L,
                requestWithStatement(1L, "I left at ten. I went home. I slept."), "alice");

        assertEquals(3, updated.statements().size());   // not collapsed into one row
        assertEquals(List.of(100L, 101L, 102L), updated.statements().stream().map(StatementResponse::id).toList());
    }
}
