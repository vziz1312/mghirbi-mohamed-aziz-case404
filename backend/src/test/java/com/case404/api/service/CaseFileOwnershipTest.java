package com.case404.api.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.lang.reflect.RecordComponent;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.case404.api.dto.CaseRequest;
import com.case404.api.dto.CaseResponse;
import com.case404.api.exception.NotCaseOwnerException;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.model.AppUser;
import com.case404.api.model.CaseFile;
import com.case404.api.model.CaseStatus;
import com.case404.api.model.Difficulty;
import com.case404.api.model.Role;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.CaseSolutionRepository;
import com.case404.api.repository.UserRepository;

/** Ownership rules: only the author or an ADMIN can change a case. Both repositories are mocks. */
@ExtendWith(MockitoExtension.class)
class CaseFileOwnershipTest {

    @Mock
    private CaseFileRepository repository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private CaseSolutionRepository solutions;

    private CaseFileService service;

    @BeforeEach
    void setUp() {
        service = new CaseFileService(repository, userRepository, solutions, new CaseOwnership(userRepository));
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

    private CaseFile caseBy(AppUser author) {
        CaseFile c = new CaseFile();
        c.setCode("002");
        c.setTitle("The Missing Ledger");
        c.setAuthor(author);
        return c;
    }

    private CaseRequest request() {
        return new CaseRequest("002", "New title", "Fraud", Difficulty.EASY,
                CaseStatus.OPEN, "Lyon, France", LocalDate.of(2026, 9, 12),
                "Paul Girard", "A ledger vanished from a locked office.");
    }

    // ---- the 9 tests ----

    @Test
    void create_setsTheAuthorFromTheUsername() {
        AppUser alice = user("alice", Role.USER);
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(alice));
        when(repository.existsByCode("002")).thenReturn(false);
        when(repository.save(any(CaseFile.class))).thenAnswer(call -> call.getArgument(0));

        CaseResponse created = service.create(request(), "alice");

        ArgumentCaptor<CaseFile> saved = ArgumentCaptor.forClass(CaseFile.class);
        verify(repository).save(saved.capture());
        assertSame(alice, saved.getValue().getAuthor());
        assertEquals("alice", created.authorUsername());
    }

    @Test
    void update_succeeds_forTheAuthor() {
        AppUser alice = user("alice", Role.USER);
        when(repository.findById(5L)).thenReturn(Optional.of(caseBy(alice)));
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(alice));
        when(repository.existsByCodeAndIdNot("002", 5L)).thenReturn(false);
        when(repository.save(any(CaseFile.class))).thenAnswer(call -> call.getArgument(0));

        CaseResponse updated = service.update(5L, request(), "alice");

        assertEquals("New title", updated.title());
        assertEquals("alice", updated.authorUsername());   // the author did not change
    }

    @Test
    void update_throwsForbidden_forANonAuthor() {
        when(repository.findById(5L)).thenReturn(Optional.of(caseBy(user("alice", Role.USER))));
        when(userRepository.findByUsername("bob")).thenReturn(Optional.of(user("bob", Role.USER)));

        assertThrows(NotCaseOwnerException.class, () -> service.update(5L, request(), "bob"));
        verify(repository, never()).save(any(CaseFile.class));
    }

    @Test
    void delete_throwsForbidden_forANonAuthor() {
        when(repository.findById(5L)).thenReturn(Optional.of(caseBy(user("alice", Role.USER))));
        when(userRepository.findByUsername("bob")).thenReturn(Optional.of(user("bob", Role.USER)));

        assertThrows(NotCaseOwnerException.class, () -> service.delete(5L, "bob"));
        verify(repository, never()).delete(any(CaseFile.class));
    }

    @Test
    void admin_canUpdateAndDelete_aCaseWrittenBySomeoneElse() {
        CaseFile others = caseBy(user("alice", Role.USER));
        when(repository.findById(5L)).thenReturn(Optional.of(others));
        when(userRepository.findByUsername("root")).thenReturn(Optional.of(user("root", Role.ADMIN)));
        when(repository.existsByCodeAndIdNot("002", 5L)).thenReturn(false);
        when(repository.save(any(CaseFile.class))).thenAnswer(call -> call.getArgument(0));

        CaseResponse updated = service.update(5L, request(), "root");
        service.delete(5L, "root");

        assertEquals("alice", updated.authorUsername());   // the admin does not become the author
        verify(repository).delete(others);
    }

    @Test
    void caseWithoutAuthor_isForbiddenForAUser_butAllowedForAnAdmin() {
        CaseFile orphan = caseBy(null);
        when(repository.findById(5L)).thenReturn(Optional.of(orphan));
        when(userRepository.findByUsername("bob")).thenReturn(Optional.of(user("bob", Role.USER)));
        when(userRepository.findByUsername("root")).thenReturn(Optional.of(user("root", Role.ADMIN)));

        assertThrows(NotCaseOwnerException.class, () -> service.delete(5L, "bob"));
        verify(repository, never()).delete(any(CaseFile.class));

        service.delete(5L, "root");
        verify(repository).delete(orphan);
    }

    @Test
    void findMine_returnsOnlyTheCasesOfThatUser() {
        AppUser alice = user("alice", Role.USER);
        when(repository.findByAuthorUsername("alice")).thenReturn(List.of(caseBy(alice)));

        List<CaseResponse> mine = service.findMine("alice");

        assertEquals(1, mine.size());
        assertEquals("alice", mine.get(0).authorUsername());
        verify(repository, never()).findAll();
    }

    @Test
    void response_exposesOnlyTheAuthorUsername() {
        CaseResponse withAuthor = CaseResponse.from(caseBy(user("alice", Role.USER)), false, 0);
        CaseResponse withoutAuthor = CaseResponse.from(caseBy(null), false, 0);

        assertEquals("alice", withAuthor.authorUsername());
        assertNull(withoutAuthor.authorUsername());

        // no field of the response can carry the user entity, an email, a hash or a role
        List<String> fields = Arrays.stream(CaseResponse.class.getRecordComponents())
                .map(RecordComponent::getName).toList();
        assertFalse(fields.contains("author"));
        assertFalse(fields.stream().anyMatch(f -> f.toLowerCase().contains("email")
                || f.toLowerCase().contains("password") || f.toLowerCase().contains("role")));
    }

    @Test
    void update_throwsNotFound_whenTheCaseDoesNotExist() {
        when(repository.findById(99L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.update(99L, request(), "alice"));
        verifyNoInteractions(userRepository);   // 404 comes before any ownership check
        verify(repository, never()).save(any(CaseFile.class));
    }
}
