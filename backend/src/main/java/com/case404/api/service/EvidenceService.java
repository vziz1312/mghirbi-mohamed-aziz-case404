package com.case404.api.service;

import com.case404.api.dto.EvidenceRequest;
import com.case404.api.dto.EvidenceResponse;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.exception.SolutionPartInUseException;
import com.case404.api.model.AppUser;
import com.case404.api.model.CaseFile;
import com.case404.api.model.Evidence;
import com.case404.api.repository.AttemptRepository;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.CaseSolutionRepository;
import com.case404.api.repository.EvidenceRepository;
import com.case404.api.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;
import java.util.function.Predicate;

@Service
@Transactional
public class EvidenceService {

    private final EvidenceRepository evidence;
    private final CaseFileRepository cases;
    private final CaseSolutionRepository solutions;
    private final CaseOwnership ownership;
    private final UserRepository users;
    private final AttemptRepository attempts;

    public EvidenceService(EvidenceRepository evidence, CaseFileRepository cases,
                           CaseSolutionRepository solutions, CaseOwnership ownership,
                           UserRepository users, AttemptRepository attempts) {
        this.evidence = evidence;
        this.cases = cases;
        this.solutions = solutions;
        this.ownership = ownership;
        this.users = users;
        this.attempts = attempts;
    }

    /** Anonymous version: never shows redHerring. */
    @Transactional(readOnly = true)
    public List<EvidenceResponse> findAll(Long caseId) {
        return findAll(caseId, null);
    }

    /**
     * All evidence, or only the items of one case when caseId is given.
     *
     * @param viewer username from the JWT, or null for an anonymous visitor
     */
    @Transactional(readOnly = true)
    public List<EvidenceResponse> findAll(Long caseId, String viewer) {
        List<Evidence> found = (caseId == null) ? evidence.findAll() : evidence.findByCaseFileIdOrderByCode(caseId);
        Predicate<Evidence> maySee = redHerringVisibility(viewer);   // built once for the whole list
        return found.stream().map(e -> EvidenceResponse.from(e, maySee.test(e))).toList();
    }

    /** Anonymous version: never shows redHerring. */
    @Transactional(readOnly = true)
    public EvidenceResponse findById(Long id) {
        return findById(id, null);
    }

    @Transactional(readOnly = true)
    public EvidenceResponse findById(Long id, String viewer) {
        Evidence item = getOrThrow(id);
        return EvidenceResponse.from(item, redHerringVisibility(viewer).test(item));
    }

    /**
     * Who may see redHerring: the author or an ADMIN, and a player who has solved the case.
     * The user and their solved cases are read HERE, once per request; testing an item
     * afterwards runs no extra "solved" query.
     */
    private Predicate<Evidence> redHerringVisibility(String viewer) {
        AppUser user = viewer == null ? null : users.findByUsername(viewer).orElse(null);
        if (user == null) {
            return item -> false;
        }
        Set<Long> solved = attempts.findSolvedCaseIds(user.getId());
        return item -> solved.contains(item.getCaseFile().getId())
                || ownership.canModify(item.getCaseFile(), user);
    }

    /** 404 if the case does not exist, then 403 unless the user owns that case. */
    public EvidenceResponse create(EvidenceRequest request, String username) {
        CaseFile caseFile = findCase(request.caseId());
        ownership.assertCanModify(caseFile, username);
        Evidence item = new Evidence();
        item.setCaseFile(caseFile);
        apply(item, request);
        // Only the author or an ADMIN gets here, so the answer may show redHerring
        return EvidenceResponse.from(evidence.save(item), true);
    }

    /**
     * An item stays in its original case. The rule is checked on the case the item ALREADY
     * belongs to, never on the caseId of the body (ignored on update), so nobody can take over
     * an item by sending their own caseId.
     */
    public EvidenceResponse update(Long id, EvidenceRequest request, String username) {
        Evidence item = getOrThrow(id);                                // 404 first
        ownership.assertCanModify(item.getCaseFile(), username);       // then 403
        apply(item, request);
        return EvidenceResponse.from(evidence.save(item), true);
    }

    public void delete(Long id, String username) {
        Evidence item = getOrThrow(id);                                // 404 first
        ownership.assertCanModify(item.getCaseFile(), username);       // then 403
        // Then 409: key evidence is stored by id (no foreign key), so deleting it would leave a dangling
        // id and nobody could ever accuse correctly. Checked after the 403, so strangers learn nothing.
        boolean isKeyEvidence = solutions.findByCaseFileId(item.getCaseFile().getId())
                .filter(solution -> solution.getKeyEvidenceIds().contains(item.getId()))
                .isPresent();
        if (isKeyEvidence) {
            throw new SolutionPartInUseException(
                    "This evidence is part of the solution. Change the solution first");
        }
        evidence.delete(item);
    }

    private Evidence getOrThrow(Long id) {
        return evidence.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Evidence", id));
    }

    private CaseFile findCase(Long caseId) {
        return cases.findById(caseId)
                .orElseThrow(() -> new ResourceNotFoundException("Case", caseId));
    }

    private void apply(Evidence item, EvidenceRequest request) {
        item.setCode(request.code());
        item.setName(request.name());
        item.setDescription(request.description());
        item.setForensicFindings(request.forensicFindings());
        if (request.redHerring() != null) {   // omitted: keep the current value
            item.setRedHerring(request.redHerring());
        }
    }
}
