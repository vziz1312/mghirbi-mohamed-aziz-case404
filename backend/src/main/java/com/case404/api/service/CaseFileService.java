package com.case404.api.service;

import com.case404.api.dto.CaseRequest;
import com.case404.api.dto.CaseResponse;
import com.case404.api.exception.DuplicateCaseCodeException;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.model.CaseFile;
import com.case404.api.repository.CaseFileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/** Business logic for cases. Controllers call this; it talks to the repository. */
@Service
@Transactional
public class CaseFileService {

    private final CaseFileRepository repository;

    public CaseFileService(CaseFileRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public List<CaseResponse> findAll() {
        return repository.findAll().stream().map(CaseResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public CaseResponse findById(Long id) {
        return CaseResponse.from(getOrThrow(id));
    }

    public CaseResponse create(CaseRequest request) {
        if (repository.existsByCode(request.code())) {
            throw new DuplicateCaseCodeException(request.code());
        }
        CaseFile caseFile = new CaseFile();
        apply(caseFile, request);
        return CaseResponse.from(repository.save(caseFile));
    }

    public CaseResponse update(Long id, CaseRequest request) {
        CaseFile caseFile = getOrThrow(id);
        if (repository.existsByCodeAndIdNot(request.code(), id)) {
            throw new DuplicateCaseCodeException(request.code());
        }
        apply(caseFile, request);
        return CaseResponse.from(repository.save(caseFile));
    }

    public void delete(Long id) {
        repository.delete(getOrThrow(id));
    }

    private CaseFile getOrThrow(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Case", id));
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
