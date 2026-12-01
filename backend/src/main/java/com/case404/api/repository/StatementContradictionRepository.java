package com.case404.api.repository;

import com.case404.api.model.StatementContradiction;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StatementContradictionRepository extends JpaRepository<StatementContradiction, Long> {

    List<StatementContradiction> findByStatementId(Long statementId);

    /** Every pair of one case (the statement's suspect belongs to the case). Used by the author's editor only. */
    List<StatementContradiction> findByStatement_Suspect_CaseFile_Id(Long caseId);

    /** Is this (statement, evidence) pair a real contradiction? The explanation is never read. */
    boolean existsByStatementIdAndEvidenceId(Long statementId, Long evidenceId);
}
