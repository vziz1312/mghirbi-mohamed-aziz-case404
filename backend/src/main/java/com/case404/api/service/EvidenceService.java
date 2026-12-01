package com.case404.api.service;

import com.case404.api.dto.EvidenceRequest;
import com.case404.api.dto.EvidenceResponse;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.exception.SolutionPartInUseException;
import com.case404.api.model.CaseFile;
import com.case404.api.model.Evidence;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.CaseSolutionRepository;
import com.case404.api.repository.EvidenceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class EvidenceService {

    private final EvidenceRepository evidence;
    private final CaseFileRepository cases;
    private final CaseSolutionRepository solutions;
    private final CaseOwnership ownership;

    public EvidenceService(EvidenceRepository evidence, CaseFileRepository cases,
                           CaseSolutionRepository solutions, CaseOwnership ownership) {
        this.evidence = evidence;
        this.cases = cases;
        this.solutions = solutions;
        this.ownership = ownership;
    }

    /** All evidence, or only the items of one case when caseId is given. */
    @Transactional(readOnly = true)
    public List<EvidenceResponse> findAll(Long caseId) {
        List<Evidence> found = (caseId == null) ? evidence.findAll() : evidence.findByCaseFileIdOrderByCode(caseId);
        return found.stream().map(EvidenceResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public EvidenceResponse findById(Long id) {
        return EvidenceResponse.from(getOrThrow(id));
    }

    /** 404 if the case does not exist, then 403 unless the user owns that case. */
    public EvidenceResponse create(EvidenceRequest request, String username) {
        CaseFile caseFile = findCase(request.caseId());
        ownership.assertCanModify(caseFile, username);
        Evidence item = new Evidence();
        item.setCaseFile(caseFile);
        apply(item, request);
        return EvidenceResponse.from(evidence.save(item));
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
        return EvidenceResponse.from(evidence.save(item));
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
    }
}
