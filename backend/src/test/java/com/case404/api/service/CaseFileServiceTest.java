package com.case404.api.service;

import java.time.LocalDate;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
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
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.UserRepository;

/** Unit test: the repository is replaced by a mock, so no database is needed. */
@ExtendWith(MockitoExtension.class)
class CaseFileServiceTest {

    @Mock
    private CaseFileRepository repository;

    @Mock
    private UserRepository userRepository;

    private CaseFileService service;

    @BeforeEach
    void setUp() {
        service = new CaseFileService(repository, userRepository, new CaseOwnership(userRepository));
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
