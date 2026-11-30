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

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.case404.api.dto.SuspectRequest;
import com.case404.api.dto.SuspectResponse;
import com.case404.api.exception.NotCaseOwnerException;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.model.AppUser;
import com.case404.api.model.CaseFile;
import com.case404.api.model.Role;
import com.case404.api.model.Suspect;
import com.case404.api.repository.CaseFileRepository;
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

    private SuspectService service;

    @BeforeEach
    void setUp() {
        service = new SuspectService(suspects, cases, new CaseOwnership(userRepository));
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
}
