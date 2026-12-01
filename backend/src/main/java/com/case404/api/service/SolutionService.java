package com.case404.api.service;

import java.util.List;
import java.util.Set;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.case404.api.dto.SolutionRequest;
import com.case404.api.dto.SolutionResponse;
import com.case404.api.exception.AccusationRefusedException;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.model.CaseFile;
import com.case404.api.model.CaseSolution;
import com.case404.api.model.Evidence;
import com.case404.api.model.Suspect;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.CaseSolutionRepository;
import com.case404.api.repository.EvidenceRepository;
import com.case404.api.repository.SuspectRepository;

/**
 * Lets the author (or an ADMIN) read and define the hidden solution of a case.
 * Order of checks, always: 404 (case) -> 403 (CaseOwnership) -> 400 (ids from another case).
 * The username comes from the JWT, never from the request body.
 */
@Service
@Transactional
public class SolutionService {

    private final CaseFileRepository cases;
    private final SuspectRepository suspects;
    private final EvidenceRepository evidence;
    private final CaseSolutionRepository solutions;
    private final CaseOwnership ownership;

    public SolutionService(CaseFileRepository cases, SuspectRepository suspects,
                           EvidenceRepository evidence, CaseSolutionRepository solutions,
                           CaseOwnership ownership) {
        this.cases = cases;
        this.suspects = suspects;
        this.evidence = evidence;
        this.solutions = solutions;
        this.ownership = ownership;
    }

    /** The author's draft: an empty one (not a 404) while nothing is saved, so the checklist can show. */
    @Transactional(readOnly = true)
    public SolutionResponse get(Long caseId, String username) {
        CaseFile caseFile = findCase(caseId);                         // 404 first
        ownership.assertCanModify(caseFile, username);                // then 403
        return SolutionResponse.from(caseFile, solutions.findByCaseFileId(caseId).orElse(null));
    }

    /** Replaces the solution of the case (creates it the first time). */
    public SolutionResponse put(Long caseId, SolutionRequest request, String username) {
        CaseFile caseFile = findCase(caseId);                         // 404 first
        ownership.assertCanModify(caseFile, username);                // then 403

        // 400: every id must belong to THIS case, so nobody can point at another case's data
        Suspect culprit = suspects.findById(request.culpritSuspectId())
                .filter(s -> s.getCaseFile().getId().equals(caseId))
                .orElseThrow(() -> new AccusationRefusedException(HttpStatus.BAD_REQUEST,
                        "The culprit does not belong to this case"));
        assertEvidenceBelongsToCase(request.keyEvidenceIds(), caseId);

        CaseSolution solution = solutions.findByCaseFileId(caseId).orElseGet(() -> {
            CaseSolution created = new CaseSolution();
            created.setCaseFile(caseFile);
            return created;
        });
        solution.setCulprit(culprit);
        solution.replaceKeyEvidence(request.keyEvidenceIds());
        solution.setExplanation(request.explanation().strip());
        return SolutionResponse.from(caseFile, solutions.save(solution));
    }

    private void assertEvidenceBelongsToCase(Set<Long> ids, Long caseId) {
        List<Evidence> found = evidence.findAllById(ids);
        boolean allExist = found.size() == ids.size();
        boolean allInCase = found.stream().allMatch(e -> e.getCaseFile().getId().equals(caseId));
        if (!allExist || !allInCase) {
            throw new AccusationRefusedException(HttpStatus.BAD_REQUEST,
                    "Some key evidence does not belong to this case");
        }
    }

    private CaseFile findCase(Long caseId) {
        return cases.findById(caseId)
                .orElseThrow(() -> new ResourceNotFoundException("Case", caseId));
    }
}
