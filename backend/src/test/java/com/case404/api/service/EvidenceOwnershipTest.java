package com.case404.api.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import com.case404.api.dto.EvidenceRequest;
import com.case404.api.dto.EvidenceResponse;
import com.case404.api.exception.NotCaseOwnerException;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.exception.SolutionPartInUseException;
import com.case404.api.model.AppUser;
import com.case404.api.model.CaseFile;
import com.case404.api.model.CaseSolution;
import com.case404.api.model.Evidence;
import com.case404.api.model.Role;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.CaseSolutionRepository;
import com.case404.api.repository.EvidenceRepository;
import com.case404.api.repository.UserRepository;

/**
 * Ownership rules for evidence: only the author of the case or an ADMIN can add, change or delete
 * its evidence. The three repositories are mocks; CaseOwnership is the real class.
 */
@ExtendWith(MockitoExtension.class)
class EvidenceOwnershipTest {

    @Mock
    private EvidenceRepository evidence;

    @Mock
    private CaseFileRepository cases;

    @Mock
    private UserRepository userRepository;

    @Mock
    private CaseSolutionRepository solutions;

    private EvidenceService service;

    @BeforeEach
    void setUp() {
        service = new EvidenceService(evidence, cases, solutions, new CaseOwnership(userRepository),
                userRepository, org.mockito.Mockito.mock(com.case404.api.repository.AttemptRepository.class));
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

    private Evidence itemIn(CaseFile caseFile) {
        Evidence e = new Evidence();
        e.setCaseFile(caseFile);
        e.setCode("E01");
        e.setName("Vintage Camera");
        return e;
    }

    private EvidenceRequest request(Long caseId) {
        return new EvidenceRequest(caseId, "E06", "Torn Glove", "Left-hand leather glove.",
                "Fibres match the library door.", null);
    }

    // ---- create ----

    @Test
    void create_succeeds_forTheAuthor() {
        AppUser alice = known("alice", Role.USER);
        when(cases.findById(5L)).thenReturn(Optional.of(caseBy(alice)));
        when(evidence.save(any(Evidence.class))).thenAnswer(call -> call.getArgument(0));

        EvidenceResponse created = service.create(request(5L), "alice");

        assertEquals("Torn Glove", created.name());
        verify(evidence).save(any(Evidence.class));
    }

    @Test
    void create_throwsForbidden_forANonAuthor() {
        when(cases.findById(5L)).thenReturn(Optional.of(caseBy(user("alice", Role.USER))));
        known("bob", Role.USER);

        assertThrows(NotCaseOwnerException.class, () -> service.create(request(5L), "bob"));
        verify(evidence, never()).save(any(Evidence.class));
    }

    @Test
    void create_succeeds_forAnAdmin() {
        when(cases.findById(5L)).thenReturn(Optional.of(caseBy(user("alice", Role.USER))));
        known("root", Role.ADMIN);
        when(evidence.save(any(Evidence.class))).thenAnswer(call -> call.getArgument(0));

        service.create(request(5L), "root");

        verify(evidence).save(any(Evidence.class));
    }

    @Test
    void create_inACaseWithoutAuthor_isForbiddenForAUser() {
        when(cases.findById(5L)).thenReturn(Optional.of(caseBy(null)));
        known("bob", Role.USER);

        assertThrows(NotCaseOwnerException.class, () -> service.create(request(5L), "bob"));
        verify(evidence, never()).save(any(Evidence.class));
    }

    @Test
    void create_inACaseWithoutAuthor_succeedsForAnAdmin() {
        when(cases.findById(5L)).thenReturn(Optional.of(caseBy(null)));
        known("root", Role.ADMIN);
        when(evidence.save(any(Evidence.class))).thenAnswer(call -> call.getArgument(0));

        service.create(request(5L), "root");

        verify(evidence).save(any(Evidence.class));
    }

    @Test
    void create_throwsNotFound_beforeAnyOwnershipCheck() {
        when(cases.findById(99L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.create(request(99L), "bob"));
        verifyNoInteractions(userRepository);   // 404 comes before the 403 rule
        verify(evidence, never()).save(any(Evidence.class));
    }

    // ---- update ----

    @Test
    void update_succeeds_forTheAuthor() {
        AppUser alice = known("alice", Role.USER);
        when(evidence.findById(5L)).thenReturn(Optional.of(itemIn(caseBy(alice))));
        when(evidence.save(any(Evidence.class))).thenAnswer(call -> call.getArgument(0));

        EvidenceResponse updated = service.update(5L, request(1L), "alice");

        assertEquals("Torn Glove", updated.name());
    }

    @Test
    void update_throwsForbidden_forANonAuthor() {
        when(evidence.findById(5L)).thenReturn(Optional.of(itemIn(caseBy(user("alice", Role.USER)))));
        known("bob", Role.USER);

        assertThrows(NotCaseOwnerException.class, () -> service.update(5L, request(1L), "bob"));
        verify(evidence, never()).save(any(Evidence.class));
    }

    @Test
    void update_succeeds_forAnAdmin() {
        when(evidence.findById(5L)).thenReturn(Optional.of(itemIn(caseBy(user("alice", Role.USER)))));
        known("root", Role.ADMIN);
        when(evidence.save(any(Evidence.class))).thenAnswer(call -> call.getArgument(0));

        service.update(5L, request(1L), "root");

        verify(evidence).save(any(Evidence.class));
    }

    @Test
    void update_inACaseWithoutAuthor_isForbiddenForAUser() {
        when(evidence.findById(5L)).thenReturn(Optional.of(itemIn(caseBy(null))));
        known("bob", Role.USER);

        assertThrows(NotCaseOwnerException.class, () -> service.update(5L, request(1L), "bob"));
        verify(evidence, never()).save(any(Evidence.class));
    }

    @Test
    void update_inACaseWithoutAuthor_succeedsForAnAdmin() {
        when(evidence.findById(5L)).thenReturn(Optional.of(itemIn(caseBy(null))));
        known("root", Role.ADMIN);
        when(evidence.save(any(Evidence.class))).thenAnswer(call -> call.getArgument(0));

        service.update(5L, request(1L), "root");

        verify(evidence).save(any(Evidence.class));
    }

    @Test
    void update_throwsNotFound_beforeAnyOwnershipCheck() {
        when(evidence.findById(99L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.update(99L, request(1L), "bob"));
        verifyNoInteractions(userRepository);   // 404 comes before the 403 rule
        verify(evidence, never()).save(any(Evidence.class));
    }

    @Test
    void update_cannotBeHijacked_byTheCaseIdOfTheBody() {
        // The item is in alice's case. bob sends the id of a case he owns in the body.
        when(evidence.findById(5L)).thenReturn(Optional.of(itemIn(caseBy(user("alice", Role.USER)))));
        known("bob", Role.USER);

        assertThrows(NotCaseOwnerException.class, () -> service.update(5L, request(7L), "bob"));
        verifyNoInteractions(cases);   // the caseId of the body is never even looked up
        verify(evidence, never()).save(any(Evidence.class));
    }

    @Test
    void update_keepsTheOriginalCase_whateverTheBodySays() {
        AppUser alice = known("alice", Role.USER);
        CaseFile original = caseBy(alice);
        when(evidence.findById(5L)).thenReturn(Optional.of(itemIn(original)));
        when(evidence.save(any(Evidence.class))).thenAnswer(call -> call.getArgument(0));

        service.update(5L, request(7L), "alice");   // the body points to another case

        verifyNoInteractions(cases);
        // the saved item is still in the original case
        ArgumentCaptor<Evidence> saved = ArgumentCaptor.forClass(Evidence.class);
        verify(evidence).save(saved.capture());
        assertSame(original, saved.getValue().getCaseFile());
    }

    // ---- delete ----

    @Test
    void delete_succeeds_forTheAuthor() {
        AppUser alice = known("alice", Role.USER);
        Evidence item = itemIn(caseBy(alice));
        when(evidence.findById(5L)).thenReturn(Optional.of(item));

        service.delete(5L, "alice");

        verify(evidence).delete(item);
    }

    @Test
    void delete_throwsForbidden_forANonAuthor() {
        when(evidence.findById(5L)).thenReturn(Optional.of(itemIn(caseBy(user("alice", Role.USER)))));
        known("bob", Role.USER);

        assertThrows(NotCaseOwnerException.class, () -> service.delete(5L, "bob"));
        verify(evidence, never()).delete(any(Evidence.class));
    }

    @Test
    void delete_succeeds_forAnAdmin() {
        Evidence item = itemIn(caseBy(user("alice", Role.USER)));
        when(evidence.findById(5L)).thenReturn(Optional.of(item));
        known("root", Role.ADMIN);

        service.delete(5L, "root");

        verify(evidence).delete(item);
    }

    @Test
    void delete_inACaseWithoutAuthor_isForbiddenForAUser() {
        when(evidence.findById(5L)).thenReturn(Optional.of(itemIn(caseBy(null))));
        known("bob", Role.USER);

        assertThrows(NotCaseOwnerException.class, () -> service.delete(5L, "bob"));
        verify(evidence, never()).delete(any(Evidence.class));
    }

    @Test
    void delete_inACaseWithoutAuthor_succeedsForAnAdmin() {
        Evidence item = itemIn(caseBy(null));
        when(evidence.findById(5L)).thenReturn(Optional.of(item));
        known("root", Role.ADMIN);

        service.delete(5L, "root");

        verify(evidence).delete(item);
    }

    @Test
    void delete_throwsNotFound_beforeAnyOwnershipCheck() {
        when(evidence.findById(99L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.delete(99L, "bob"));
        verifyNoInteractions(userRepository);   // 404 comes before the 403 rule
        verify(evidence, never()).delete(any(Evidence.class));
    }

    // ---- key evidence of the solution cannot be deleted ----

    private CaseFile caseWithId(AppUser author, long id) {
        CaseFile c = caseBy(author);
        ReflectionTestUtils.setField(c, "id", id);
        return c;
    }

    private Evidence itemWithId(CaseFile caseFile, long id) {
        Evidence e = itemIn(caseFile);
        ReflectionTestUtils.setField(e, "id", id);
        return e;
    }

    /** The saved solution of the case: these evidence ids prove it. */
    private void solutionWithKeyEvidence(CaseFile caseFile, Long... keyIds) {
        CaseSolution solution = new CaseSolution();
        solution.setCaseFile(caseFile);
        solution.replaceKeyEvidence(Set.of(keyIds));
        solution.setExplanation("Because.");
        when(solutions.findByCaseFileId(caseFile.getId())).thenReturn(Optional.of(solution));
    }

    @Test
    void delete_aKeyEvidenceItem_is409_andNothingIsDeleted() {
        AppUser alice = known("alice", Role.USER);
        CaseFile c = caseWithId(alice, 1L);
        Evidence key = itemWithId(c, 10L);
        when(evidence.findById(10L)).thenReturn(Optional.of(key));
        solutionWithKeyEvidence(c, 10L, 11L);

        SolutionPartInUseException ex =
                assertThrows(SolutionPartInUseException.class, () -> service.delete(10L, "alice"));

        assertEquals("This evidence is part of the solution. Change the solution first", ex.getMessage());
        verify(evidence, never()).delete(any(Evidence.class));
    }

    @Test
    void delete_anAdmin_alsoGets409ForKeyEvidence() {
        known("root", Role.ADMIN);
        CaseFile c = caseWithId(user("alice", Role.USER), 1L);
        when(evidence.findById(10L)).thenReturn(Optional.of(itemWithId(c, 10L)));
        solutionWithKeyEvidence(c, 10L);

        assertThrows(SolutionPartInUseException.class, () -> service.delete(10L, "root"));
        verify(evidence, never()).delete(any(Evidence.class));
    }

    @Test
    void delete_anEvidenceItemThatIsNotKey_works_evenWhenTheCaseHasASolution() {
        AppUser alice = known("alice", Role.USER);
        CaseFile c = caseWithId(alice, 1L);
        Evidence decoy = itemWithId(c, 12L);
        when(evidence.findById(12L)).thenReturn(Optional.of(decoy));
        solutionWithKeyEvidence(c, 10L, 11L);

        service.delete(12L, "alice");

        verify(evidence).delete(decoy);
    }

    @Test
    void delete_evidenceOfACaseWithNoSolution_works() {
        AppUser alice = known("alice", Role.USER);
        CaseFile c = caseWithId(alice, 1L);
        Evidence item = itemWithId(c, 10L);
        when(evidence.findById(10L)).thenReturn(Optional.of(item));
        when(solutions.findByCaseFileId(1L)).thenReturn(Optional.empty());

        service.delete(10L, "alice");

        verify(evidence).delete(item);
    }

    @Test
    void delete_keyEvidence_byANonAuthor_is403_andTheSolutionIsNeverRead() {
        known("bob", Role.USER);
        CaseFile c = caseWithId(user("alice", Role.USER), 1L);
        when(evidence.findById(10L)).thenReturn(Optional.of(itemWithId(c, 10L)));

        assertThrows(NotCaseOwnerException.class, () -> service.delete(10L, "bob"));

        // A stranger must not learn which evidence is key from the error they get
        verify(solutions, never()).findByCaseFileId(any());
        verify(evidence, never()).delete(any(Evidence.class));
    }

    @Test
    void update_keyEvidence_isStillAllowed() {
        AppUser alice = known("alice", Role.USER);
        CaseFile c = caseWithId(alice, 1L);
        when(evidence.findById(10L)).thenReturn(Optional.of(itemWithId(c, 10L)));
        when(evidence.save(any(Evidence.class))).thenAnswer(call -> call.getArgument(0));

        EvidenceResponse updated = service.update(10L, request(1L), "alice");

        assertEquals("Torn Glove", updated.name());
        verifyNoInteractions(solutions);   // only deleting is protected
    }
}
