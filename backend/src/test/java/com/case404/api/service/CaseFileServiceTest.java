package com.case404.api.service;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import org.springframework.test.util.ReflectionTestUtils;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import static org.mockito.ArgumentMatchers.any;
import org.mockito.Mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import org.mockito.junit.jupiter.MockitoExtension;

import com.case404.api.dto.CaseRequest;
import com.case404.api.dto.CaseResponse;
import com.case404.api.exception.DuplicateCaseCodeException;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.model.AppUser;
import com.case404.api.model.CaseFile;
import com.case404.api.model.CaseStatus;
import com.case404.api.model.Difficulty;
import com.case404.api.model.Evidence;
import com.case404.api.model.Suspect;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.CaseSolutionRepository;
import com.case404.api.repository.UserRepository;

/** Unit test: the repository is replaced by a mock, so no database is needed. */
@ExtendWith(MockitoExtension.class)
class CaseFileServiceTest {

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

    /** A case with an id and the given number of suspects and evidence items. */
    private CaseFile caseWith(long id, int suspects, int evidence) {
        CaseFile c = new CaseFile();
        ReflectionTestUtils.setField(c, "id", id);
        for (int i = 0; i < suspects; i++) {
            c.getSuspects().add(new Suspect());
        }
        for (int i = 0; i < evidence; i++) {
            c.getEvidence().add(new Evidence());
        }
        return c;
    }

    // ---- the public "playable" flag ----

    @Test
    void findAll_marksOnlyTheCasesWithASolutionAndEnoughContentAsPlayable() {
        CaseFile ready = caseWith(1L, 2, 2);          // solution + enough content
        CaseFile noSolution = caseWith(2L, 3, 3);     // enough content, no solution
        CaseFile thin = caseWith(3L, 1, 1);           // has a solution but too little content
        when(repository.findAll()).thenReturn(List.of(ready, noSolution, thin));
        when(solutions.findCaseIdsWithSolution()).thenReturn(List.of(1L, 3L));

        List<CaseResponse> list = service.findAll();

        assertEquals(List.of(true, false, false), list.stream().map(CaseResponse::playable).toList());
        // one query for the whole list, never one per case
        verify(solutions).findCaseIdsWithSolution();
        verify(solutions, never()).existsByCaseFileId(any());
    }

    @Test
    void findById_isPlayable_whenTheSolutionExistsAndTheContentIsEnough() {
        when(repository.findById(1L)).thenReturn(Optional.of(caseWith(1L, 2, 2)));
        when(solutions.existsByCaseFileId(1L)).thenReturn(true);

        assertTrue(service.findById(1L).playable());
    }

    @Test
    void findById_isNotPlayable_withoutASolution() {
        when(repository.findById(1L)).thenReturn(Optional.of(caseWith(1L, 4, 4)));
        when(solutions.existsByCaseFileId(1L)).thenReturn(false);

        assertFalse(service.findById(1L).playable());
    }

    @Test
    void create_returnsANotPlayableCase_andNeverAsksForASolution() {
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(new AppUser()));
        when(repository.existsByCode("002")).thenReturn(false);
        when(repository.save(any(CaseFile.class))).thenAnswer(call -> call.getArgument(0));

        assertFalse(service.create(sampleRequest(), "alice").playable());
        verify(solutions, never()).existsByCaseFileId(any());
    }

    private CaseRequest sampleRequest() {
        return new CaseRequest("002", "The Missing Ledger", "Fraud", Difficulty.EASY,
                CaseStatus.OPEN, "Lyon, France", LocalDate.of(2026, 9, 12),
                "Paul Girard", "A ledger vanished from a locked office.");
    }

    @Test
    void create_savesTheCase_whenCodeIsFree() {
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(new AppUser()));
        when(repository.existsByCode("002")).thenReturn(false);
        when(repository.save(any(CaseFile.class))).thenAnswer(call -> call.getArgument(0));

        CaseResponse created = service.create(sampleRequest(), "alice");

        assertEquals("The Missing Ledger", created.title());
        assertEquals(CaseStatus.OPEN, created.status());
        verify(repository).save(any(CaseFile.class));
    }

    @Test
    void create_throws_whenCodeAlreadyUsed() {
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(new AppUser()));
        when(repository.existsByCode("002")).thenReturn(true);

        assertThrows(DuplicateCaseCodeException.class, () -> service.create(sampleRequest(), "alice"));
        verify(repository, never()).save(any(CaseFile.class));
    }

    @Test
    void findById_throws_whenCaseDoesNotExist() {
        when(repository.findById(99L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.findById(99L));
    }

    @Test
    void delete_throws_whenCaseDoesNotExist() {
        when(repository.findById(99L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.delete(99L, "alice"));
        verify(repository, never()).delete(any(CaseFile.class));
    }
}
