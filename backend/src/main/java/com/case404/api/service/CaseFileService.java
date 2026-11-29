package com.case404.api.service;

import com.case404.api.dto.CaseRequest;
import com.case404.api.dto.CaseResponse;
import com.case404.api.exception.DuplicateCaseCodeException;
import com.case404.api.exception.NotCaseOwnerException;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.model.AppUser;
import com.case404.api.model.CaseFile;
import com.case404.api.model.Role;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Business logic for cases. Controllers call this; it talks to the repositories.
 * The username passed to create/update/delete always comes from the JWT, never from the request body.
 */
@Service
@Transactional
public class CaseFileService {

    private final CaseFileRepository repository;
    private final UserRepository userRepository;

    public CaseFileService(CaseFileRepository repository, UserRepository userRepository) {
        this.repository = repository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<CaseResponse> findAll() {
        return repository.findAll().stream().map(CaseResponse::from).toList();
    }

    /** Cases written by the given user. readOnly transaction: the lazy author is loaded in CaseResponse.from. */
    @Transactional(readOnly = true)
    public List<CaseResponse> findMine(String username) {
        return repository.findByAuthorUsername(username).stream().map(CaseResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public CaseResponse findById(Long id) {
        return CaseResponse.from(getOrThrow(id));
    }

    public CaseResponse create(CaseRequest request, String username) {
        AppUser author = getUserOrThrow(username);
        if (repository.existsByCode(request.code())) {
            throw new DuplicateCaseCodeException(request.code());
        }
        CaseFile caseFile = new CaseFile();
        apply(caseFile, request);
        caseFile.setAuthor(author);
        return CaseResponse.from(repository.save(caseFile));
    }

    public CaseResponse update(Long id, CaseRequest request, String username) {
        CaseFile caseFile = getOrThrow(id);               // 404 first
        assertCanModify(caseFile, username);              // then 403, before any other check
        if (repository.existsByCodeAndIdNot(request.code(), id)) {
            throw new DuplicateCaseCodeException(request.code());
        }
        apply(caseFile, request);                         // apply() never touches the author
        return CaseResponse.from(repository.save(caseFile));
    }

    public void delete(Long id, String username) {
        CaseFile caseFile = getOrThrow(id);
        assertCanModify(caseFile, username);
        repository.delete(caseFile);
    }

    private CaseFile getOrThrow(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Case", id));
    }

    private AppUser getUserOrThrow(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException("User " + username + " not found"));
    }

    /** Allowed: the author, or an ADMIN. A case with no author can only be changed by an ADMIN. */
    private void assertCanModify(CaseFile caseFile, String username) {
        AppUser user = getUserOrThrow(username);
        boolean isAdmin = user.getRole() == Role.ADMIN;
        boolean isAuthor = caseFile.getAuthor() != null
                && caseFile.getAuthor().getUsername().equals(username);
        if (!isAdmin && !isAuthor) {
            throw new NotCaseOwnerException();
        }
    }

    private void apply(CaseFile caseFile, CaseRequest request) {
        caseFile.setCode(request.code());
        caseFile.setTitle(request.title());
        caseFile.setCategory(request.category());
        caseFile.setDifficulty(request.difficulty());
        caseFile.setStatus(request.status());
        caseFile.setLocation(request.location());
        caseFile.setIncidentDate(request.incidentDate());
        caseFile.setVictimName(request.victimName());
        caseFile.setDescription(request.description());
    }
}
