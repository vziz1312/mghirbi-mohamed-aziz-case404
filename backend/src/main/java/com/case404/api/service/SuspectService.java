package com.case404.api.service;

import com.case404.api.dto.SuspectRequest;
import com.case404.api.dto.SuspectResponse;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.model.CaseFile;
import com.case404.api.model.Suspect;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.SuspectRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class SuspectService {

    private final SuspectRepository suspects;
    private final CaseFileRepository cases;

    public SuspectService(SuspectRepository suspects, CaseFileRepository cases) {
        this.suspects = suspects;
        this.cases = cases;
    }

    /** All suspects, or only those of one case when caseId is given. */
    @Transactional(readOnly = true)
    public List<SuspectResponse> findAll(Long caseId) {
        List<Suspect> found = (caseId == null) ? suspects.findAll() : suspects.findByCaseFileId(caseId);
        return found.stream().map(SuspectResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public SuspectResponse findById(Long id) {
        return SuspectResponse.from(getOrThrow(id));
    }

    public SuspectResponse create(SuspectRequest request) {
        Suspect suspect = new Suspect();
        suspect.setCaseFile(findCase(request.caseId()));
        apply(suspect, request);
        return SuspectResponse.from(suspects.save(suspect));
    }

    /** A suspect stays in its original case: caseId in the body is only used on creation. */
    public SuspectResponse update(Long id, SuspectRequest request) {
        Suspect suspect = getOrThrow(id);
        apply(suspect, request);
        return SuspectResponse.from(suspects.save(suspect));
    }

    public void delete(Long id) {
        suspects.delete(getOrThrow(id));
    }

    private Suspect getOrThrow(Long id) {
        return suspects.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Suspect", id));
    }

    private CaseFile findCase(Long caseId) {
        return cases.findById(caseId)
                .orElseThrow(() -> new ResourceNotFoundException("Case", caseId));
    }

    private void apply(Suspect suspect, SuspectRequest request) {
        suspect.setName(request.name());
        suspect.setRole(request.role());
        suspect.setAge(request.age());
        suspect.setConnection(request.connection());
        suspect.setDescription(request.description());
        suspect.setStatement(request.statement());
    }
}
