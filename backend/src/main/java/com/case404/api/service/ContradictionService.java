package com.case404.api.service;

import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.case404.api.dto.ContradictionPair;
import com.case404.api.dto.ContradictionsRequest;
import com.case404.api.dto.ContradictionsResponse;
import com.case404.api.exception.AccusationRefusedException;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.model.CaseFile;
import com.case404.api.model.Evidence;
import com.case404.api.model.Statement;
import com.case404.api.model.StatementContradiction;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.EvidenceRepository;
import com.case404.api.repository.StatementContradictionRepository;
import com.case404.api.repository.StatementRepository;

/**
 * Lets the author (or an ADMIN) read and replace the hidden contradictions of a case: which
 * evidence item contradicts which sentence of a suspect. The flag check of the players reads
 * the same table (ContradictionFlagService), so what is saved here is what makes a flag correct.
 * Order of checks, always: 404 (case) -> 403 (CaseOwnership) -> 400 (duplicate, then ids).
 * The username comes from the JWT, never from the request body.
 * Optional by design: a case with no pair at all is still playable (see PlayableRule).
 */
@Service
@Transactional
public class ContradictionService {

    /**
     * One message for "does not exist" and "belongs to another case": the author cannot learn
     * from the answer whether an id exists somewhere else.
     */
    static final String NOT_IN_THIS_CASE = "Some statements or evidence items do not belong to this case";

    private static final Comparator<ContradictionPair> BY_STATEMENT_THEN_EVIDENCE =
            Comparator.comparing(ContradictionPair::statementId).thenComparing(ContradictionPair::evidenceId);

    private final CaseFileRepository cases;
    private final StatementRepository statements;
    private final EvidenceRepository evidence;
    private final StatementContradictionRepository contradictions;
    private final CaseOwnership ownership;

    public ContradictionService(CaseFileRepository cases, StatementRepository statements,
                                EvidenceRepository evidence, StatementContradictionRepository contradictions,
                                CaseOwnership ownership) {
        this.cases = cases;
        this.statements = statements;
        this.evidence = evidence;
        this.contradictions = contradictions;
        this.ownership = ownership;
    }

    /** The saved pairs of the case (an empty list, not a 404, while none is defined). */
    @Transactional(readOnly = true)
    public ContradictionsResponse get(Long caseId, String username) {
        CaseFile caseFile = findCase(caseId);                         // 404 first
        ownership.assertCanModify(caseFile, username);                // then 403
        return toResponse(pairsOf(contradictions.findByStatement_Suspect_CaseFile_Id(caseId)));
    }

    /**
     * Replaces the whole list. It works by difference (remove the pairs that are gone, add the new
     * ones) instead of "delete all, insert all": Hibernate sends inserts before deletes, so re-inserting
     * a pair that stays would hit the unique (statement, evidence) constraint. It also means a pair that
     * stays keeps its row, and so its stored explanation (case 001 has explanations; authored pairs have "").
     */
    public ContradictionsResponse put(Long caseId, ContradictionsRequest request, String username) {
        CaseFile caseFile = findCase(caseId);                         // 404 first
        ownership.assertCanModify(caseFile, username);                // then 403

        Set<ContradictionPair> wanted = new LinkedHashSet<>(request.contradictions());
        if (wanted.size() != request.contradictions().size()) {
            throw new AccusationRefusedException(HttpStatus.BAD_REQUEST, "The same pair is listed twice");
        }

        // 400: every id must exist AND belong to THIS case, with one message for both reasons
        Map<Long, Statement> statementsById = loadStatementsOfCase(wanted, caseId);
        Map<Long, Evidence> evidenceById = loadEvidenceOfCase(wanted, caseId);

        List<StatementContradiction> saved = contradictions.findByStatement_Suspect_CaseFile_Id(caseId);
        Set<ContradictionPair> alreadySaved = pairsOf(saved);

        List<StatementContradiction> gone = saved.stream()
                .filter(row -> !wanted.contains(pairOf(row)))
                .toList();
        contradictions.deleteAll(gone);

        List<StatementContradiction> added = wanted.stream()
                .filter(pair -> !alreadySaved.contains(pair))
                .map(pair -> newRow(statementsById.get(pair.statementId()), evidenceById.get(pair.evidenceId())))
                .toList();
        contradictions.saveAll(added);

        return toResponse(wanted);
    }

    private Map<Long, Statement> loadStatementsOfCase(Set<ContradictionPair> pairs, Long caseId) {
        Set<Long> ids = pairs.stream().map(ContradictionPair::statementId).collect(Collectors.toSet());
        List<Statement> found = statements.findAllById(ids);
        boolean allExist = found.size() == ids.size();
        boolean allInCase = found.stream().allMatch(s -> s.getSuspect().getCaseFile().getId().equals(caseId));
        if (!allExist || !allInCase) {
            throw new AccusationRefusedException(HttpStatus.BAD_REQUEST, NOT_IN_THIS_CASE);
        }
        return found.stream().collect(Collectors.toMap(Statement::getId, Function.identity()));
    }

    private Map<Long, Evidence> loadEvidenceOfCase(Set<ContradictionPair> pairs, Long caseId) {
        Set<Long> ids = pairs.stream().map(ContradictionPair::evidenceId).collect(Collectors.toSet());
        List<Evidence> found = evidence.findAllById(ids);
        boolean allExist = found.size() == ids.size();
        boolean allInCase = found.stream().allMatch(e -> e.getCaseFile().getId().equals(caseId));
        if (!allExist || !allInCase) {
            throw new AccusationRefusedException(HttpStatus.BAD_REQUEST, NOT_IN_THIS_CASE);
        }
        return found.stream().collect(Collectors.toMap(Evidence::getId, Function.identity()));
    }

    /** The explanation column is NOT NULL and nothing in the app writes one for authored pairs, so it is "". */
    private StatementContradiction newRow(Statement statement, Evidence evidence) {
        StatementContradiction row = new StatementContradiction();
        row.setStatement(statement);
        row.setEvidence(evidence);
        row.setExplanation("");
        return row;
    }

    private ContradictionPair pairOf(StatementContradiction row) {
        return new ContradictionPair(row.getStatement().getId(), row.getEvidence().getId());
    }

    private Set<ContradictionPair> pairsOf(List<StatementContradiction> rows) {
        return rows.stream().map(this::pairOf).collect(Collectors.toCollection(HashSet::new));
    }

    /** Ids only, sorted so the JSON is stable. The stored explanation is never copied out. */
    private ContradictionsResponse toResponse(Set<ContradictionPair> pairs) {
        return new ContradictionsResponse(pairs.stream().sorted(BY_STATEMENT_THEN_EVIDENCE).toList());
    }

    private CaseFile findCase(Long caseId) {
        return cases.findById(caseId)
                .orElseThrow(() -> new ResourceNotFoundException("Case", caseId));
    }
}
