package com.case404.api.service;

import com.case404.api.dto.EvidenceRequest;
import com.case404.api.dto.EvidenceResponse;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.model.CaseFile;
import com.case404.api.model.Evidence;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.EvidenceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class EvidenceService {

    private final EvidenceRepository evidence;
    private final CaseFileRepository cases;

    public EvidenceService(EvidenceRepository evidence, CaseFileRepository cases) {
        this.evidence = evidence;
        this.cases = cases;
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

    public EvidenceResponse create(EvidenceRequest request) {
        Evidence item = new Evidence();
        item.setCaseFile(findCase(request.caseId()));
        apply(item, request);
        return EvidenceResponse.from(evidence.save(item));
    }

    /** An item stays in its original case: caseId in the body is only used on creation. */
    public EvidenceResponse update(Long id, EvidenceRequest request) {
        Evidence item = getOrThrow(id);
        apply(item, request);
        return EvidenceResponse.from(evidence.save(item));
    }

    public void delete(Long id) {
        evidence.delete(getOrThrow(id));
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
