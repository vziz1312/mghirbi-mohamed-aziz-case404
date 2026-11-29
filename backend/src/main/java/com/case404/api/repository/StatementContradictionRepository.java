package com.case404.api.repository;

import com.case404.api.model.StatementContradiction;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StatementContradictionRepository extends JpaRepository<StatementContradiction, Long> {

    List<StatementContradiction> findByStatementId(Long statementId);

    /** Is this (statement, evidence) pair a real contradiction? The explanation is never read. */
    boolean existsByStatementIdAndEvidenceId(Long statementId, Long evidenceId);
}
