package com.case404.api.service;

import com.case404.api.dto.CaseRequest;
import com.case404.api.dto.CaseResponse;
import com.case404.api.exception.DuplicateCaseCodeException;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.model.AppUser;
import com.case404.api.model.CaseFile;
import com.case404.api.model.PlayableRule;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.CaseSolutionRepository;
import com.case404.api.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Business logic for cases. Controllers call this; it talks to the repositories.
 * The username passed to create/update/delete always comes from the JWT, never from the request body.
 */
@Service
@Transactional
public class CaseFileService {

    private final CaseFileRepository repository;
    private final UserRepository userRepository;
    private final CaseSolutionRepository solutions;
    private final CaseOwnership ownership;

    public CaseFileService(CaseFileRepository repository, UserRepository userRepository,
                           CaseSolutionRepository solutions, CaseOwnership ownership) {
        this.repository = repository;
        this.userRepository = userRepository;
        this.solutions = solutions;
        this.ownership = ownership;
    }

    @Transactional(readOnly = true)
    public List<CaseResponse> findAll() {
        return toResponses(repository.findAll());
    }

    /** Cases written by the given user. readOnly transaction: the lazy author is loaded in CaseResponse.from. */
    @Transactional(readOnly = true)
    public List<CaseResponse> findMine(String username) {
        return toResponses(repository.findByAuthorUsername(username));
    }

    @Transactional(readOnly = true)
    public CaseResponse findById(Long id) {
        CaseFile caseFile = getOrThrow(id);
        return toResponse(caseFile, solutions.existsByCaseFileId(id), hintCount(id));
    }

    public CaseResponse create(CaseRequest request, String username) {
        AppUser author = getUserOrThrow(username);
        if (repository.existsByCode(request.code())) {
            throw new DuplicateCaseCodeException(request.code());
        }
        CaseFile caseFile = new CaseFile();
        apply(caseFile, request);
        caseFile.setAuthor(author);
        // A brand-new case has no solution and no content yet, so it can never be playable (nor have hints)
        return toResponse(repository.save(caseFile), false, 0);
    }

    public CaseResponse update(Long id, CaseRequest request, String username) {
        CaseFile caseFile = getOrThrow(id);               // 404 first
        ownership.assertCanModify(caseFile, username);    // then 403, before any other check
        if (repository.existsByCodeAndIdNot(request.code(), id)) {
            throw new DuplicateCaseCodeException(request.code());
        }
        apply(caseFile, request);                         // apply() never touches the author
        return toResponse(repository.save(caseFile), solutions.existsByCaseFileId(id), hintCount(id));
    }

    public void delete(Long id, String username) {
        CaseFile caseFile = getOrThrow(id);
        ownership.assertCanModify(caseFile, username);
        repository.delete(caseFile);
    }

    /**
     * Two queries for the whole list, whatever its size: the ids of the cases that have a solution
     * (never loads a solution) and the number of hints per case (never loads a hint).
     */
    private List<CaseResponse> toResponses(List<CaseFile> found) {
        Set<Long> withSolution = new HashSet<>(solutions.findCaseIdsWithSolution());
        Map<Long, Long> hintCounts = repository.countHintsPerCase().stream().collect(Collectors.toMap(
                CaseFileRepository.HintCount::getCaseId, CaseFileRepository.HintCount::getTotal));
        return found.stream()
                .map(c -> toResponse(c, withSolution.contains(c.getId()),
                        hintCounts.getOrDefault(c.getId(), 0L).intValue()))   // no row means no hint
                .toList();
    }

    private CaseResponse toResponse(CaseFile caseFile, boolean hasSolution, int hintCount) {
        // PlayableRule does not look at hints: a case without any stays playable
        return CaseResponse.from(caseFile, PlayableRule.isPlayable(caseFile, hasSolution), hintCount);
    }

    private int hintCount(Long caseId) {
        return (int) repository.countHints(caseId);
    }

    private CaseFile getOrThrow(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Case", id));
    }

    private AppUser getUserOrThrow(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException("User " + username + " not found"));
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
