package com.case404.api.service;

import com.case404.api.dto.SuspectRequest;
import com.case404.api.dto.SuspectResponse;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.exception.SolutionPartInUseException;
import com.case404.api.model.CaseFile;
import com.case404.api.model.Suspect;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.CaseSolutionRepository;
import com.case404.api.repository.SuspectRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class SuspectService {

    private final SuspectRepository suspects;
    private final CaseFileRepository cases;
    private final CaseSolutionRepository solutions;
    private final CaseOwnership ownership;

    public SuspectService(SuspectRepository suspects, CaseFileRepository cases,
                          CaseSolutionRepository solutions, CaseOwnership ownership) {
        this.suspects = suspects;
        this.cases = cases;
        this.solutions = solutions;
        this.ownership = ownership;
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

    /** 404 if the case does not exist, then 403 unless the user owns that case. */
    public SuspectResponse create(SuspectRequest request, String username) {
        CaseFile caseFile = findCase(request.caseId());
        ownership.assertCanModify(caseFile, username);
        Suspect suspect = new Suspect();
        suspect.setCaseFile(caseFile);
        apply(suspect, request);
        return SuspectResponse.from(suspects.save(suspect));
    }

    /**
     * A suspect stays in its original case. The rule is checked on the case the suspect ALREADY
     * belongs to, never on the caseId of the body (ignored on update), so nobody can take over
     * a suspect by sending their own caseId.
     */
    public SuspectResponse update(Long id, SuspectRequest request, String username) {
        Suspect suspect = getOrThrow(id);                              // 404 first
        ownership.assertCanModify(suspect.getCaseFile(), username);    // then 403
        apply(suspect, request);
        return SuspectResponse.from(suspects.save(suspect));
    }

    public void delete(Long id, String username) {
        Suspect suspect = getOrThrow(id);                              // 404 first
        ownership.assertCanModify(suspect.getCaseFile(), username);    // then 403
        // Then 409: the culprit of the solution cannot disappear, or the case would silently stop
        // being playable. Checked after the 403, so only the author or an ADMIN ever sees this message.
        boolean isTheCulprit = solutions.findByCaseFileId(suspect.getCaseFile().getId())
                .filter(solution -> solution.getCulprit().getId().equals(suspect.getId()))
                .isPresent();
        if (isTheCulprit) {
            throw new SolutionPartInUseException(
                    "This suspect is the culprit of the solution. Change the solution first");
        }
        suspects.delete(suspect);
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
        // Text + one testimony row per line; null leaves the testimony alone (see StatementSync)
        StatementSync.apply(suspect, request.statement());
    }
}
