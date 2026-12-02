package com.case404.api.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import com.case404.api.dto.HintsRequest;
import com.case404.api.dto.MyHintsResponse;
import com.case404.api.dto.RevealHintRequest;
import com.case404.api.dto.RevealHintResponse;
import com.case404.api.exception.AccusationRefusedException;
import com.case404.api.exception.NotCaseOwnerException;
import com.case404.api.model.AppUser;
import com.case404.api.model.CaseFile;
import com.case404.api.model.Evidence;
import com.case404.api.model.HintProgress;
import com.case404.api.model.Role;
import com.case404.api.model.Suspect;
import com.case404.api.repository.AttemptRepository;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.CaseSolutionRepository;
import com.case404.api.repository.HintProgressRepository;
import com.case404.api.repository.UserRepository;

/**
 * Hint rules. The repositories are mocks; the progress mock remembers what was saved, so
 * several calls in a row behave like they would with a database.
 */
@ExtendWith(MockitoExtension.class)
class HintServiceTest {

    private static final List<String> HINTS = List.of("first hint", "second hint", "third hint");

    @Mock
    private CaseFileRepository cases;
    @Mock
    private UserRepository users;
    @Mock
    private CaseSolutionRepository solutions;
    @Mock
    private AttemptRepository attempts;
    @Mock
    private HintProgressRepository progresses;

    private HintService service;
    private CaseFile caseFile;
    private HintProgress stored;   // the "database row"

    @BeforeEach
    void setUp() {
        service = new HintService(cases, users, solutions, attempts, progresses, new CaseOwnership(users));
        AppUser alice = user(1L, "alice");
        AppUser bob = user(2L, "bob");

        // A playable case written by alice: 2 suspects, 2 evidence items, a solution, 3 hints
        caseFile = new CaseFile();
        caseFile.setAuthor(alice);
        caseFile.getSuspects().addAll(List.of(new Suspect(), new Suspect()));
        caseFile.getEvidence().addAll(List.of(new Evidence(), new Evidence()));
        caseFile.replaceHints(HINTS);

        lenient().when(users.findByUsername("alice")).thenReturn(Optional.of(alice));
        lenient().when(users.findByUsername("bob")).thenReturn(Optional.of(bob));
        lenient().when(cases.findById(5L)).thenReturn(Optional.of(caseFile));
        lenient().when(solutions.existsByCaseFileId(5L)).thenReturn(true);
        lenient().when(progresses.findByUserIdAndCaseFileId(2L, 5L))
                .thenAnswer(call -> Optional.ofNullable(stored));
        lenient().when(progresses.save(any(HintProgress.class))).thenAnswer(call -> {
            stored = call.getArgument(0);
            return stored;
        });
    }

    private AppUser user(Long id, String username) {
        AppUser u = new AppUser();
        ReflectionTestUtils.setField(u, "id", id);
        u.setUsername(username);
        u.setRole(Role.USER);
        return u;
    }

    private RevealHintResponse reveal(int index) {
        return service.reveal(5L, new RevealHintRequest(index), "bob");
    }

    private void assertRefused(HttpStatus status, int index) {
        AccusationRefusedException refused =
                assertThrows(AccusationRefusedException.class, () -> reveal(index));
        assertEquals(status, refused.getStatus());
    }

    // ---- a player never gets unrevealed hints ----

    @Test
    void myHints_isEmpty_beforeAnyReveal_butGivesTheTotal() {
        assertEquals(new MyHintsResponse(List.of(), 3), service.myHints(5L, "bob"));
    }

    @Test
    void myHints_returnsOnlyTheRevealedOnes() {
        reveal(1);

        assertEquals(List.of("first hint"), service.myHints(5L, "bob").revealed());
    }

    @Test
    void reveal_returnsOnlyTheAskedHint() {
        assertEquals(new RevealHintResponse(1, "first hint", 3), reveal(1));
    }

    @Test
    void reveal_cannotSkipAhead_andStoresNothing() {
        assertRefused(HttpStatus.CONFLICT, 2);
        verify(progresses, never()).save(any());
    }

    @Test
    void getAll_isRefusedToAPlayer() {
        assertThrows(NotCaseOwnerException.class, () -> service.getAll(5L, "bob"));
    }

    // ---- reveal is idempotent and capped ----

    @Test
    void reveal_sameIndexTwice_usesOnlyOneHint() {
        RevealHintResponse first = reveal(1);
        RevealHintResponse again = reveal(1);

        assertEquals(first, again);
        assertEquals(1, stored.getRevealedCount());
    }

    @Test
    void reveal_anOlderHintAgain_doesNotLowerTheCount() {
        reveal(1);
        reveal(2);
        reveal(1);

        assertEquals(2, stored.getRevealedCount());
    }

    @Test
    void reveal_isCappedAtTheNumberOfHints() {
        reveal(1);
        reveal(2);
        reveal(3);

        assertRefused(HttpStatus.CONFLICT, 4);
        assertEquals(3, stored.getRevealedCount());
    }

    @Test
    void reveal_isCapped_whenTheCaseHasFewerThanThreeHints() {
        caseFile.replaceHints(List.of("only hint"));
        reveal(1);

        assertRefused(HttpStatus.CONFLICT, 2);
        assertEquals(1, stored.getRevealedCount());
    }

    // ---- other refusals ----

    @Test
    void reveal_isRefused_toTheAuthor() {
        AccusationRefusedException refused = assertThrows(AccusationRefusedException.class,
                () -> service.reveal(5L, new RevealHintRequest(1), "alice"));
        assertEquals(HttpStatus.FORBIDDEN, refused.getStatus());
    }

    @Test
    void reveal_isRefused_onAnUnplayableCase() {
        when(solutions.existsByCaseFileId(5L)).thenReturn(false);

        assertRefused(HttpStatus.CONFLICT, 1);
    }

    @Test
    void reveal_isRefused_afterSolving() {
        when(attempts.existsByUserIdAndCaseFileIdAndCorrectTrue(2L, 5L)).thenReturn(true);

        assertRefused(HttpStatus.CONFLICT, 1);
    }

    // ---- writing ----

    @Test
    void replace_isRefused_toANonOwner_andChangesNothing() {
        assertThrows(NotCaseOwnerException.class,
                () -> service.replace(5L, new HintsRequest(List.of("hacked")), "bob"));

        assertEquals(HINTS, caseFile.getHints());
    }

    @Test
    void replace_byTheAuthor_keepsOrderAndStripsSpaces() {
        service.replace(5L, new HintsRequest(List.of("  b ", "a")), "alice");

        assertEquals(List.of("b", "a"), caseFile.getHints());
    }
}
