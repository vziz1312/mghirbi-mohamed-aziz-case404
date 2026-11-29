package com.case404.api.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.case404.api.model.ContradictionFlag;

public interface ContradictionFlagRepository extends JpaRepository<ContradictionFlag, Long> {

    /** Wrong flags used by this player on this case (the limit is counted in the database). */
    long countByUserIdAndCaseFileIdAndCorrectFalse(Long userId, Long caseId);

    /** The same pair flagged before, to apply the repeat rule. */
    Optional<ContradictionFlag> findByUserIdAndCaseFileIdAndStatementIdAndEvidenceId(
            Long userId, Long caseId, Long statementId, Long evidenceId);

    /** Only the correct flags, oldest first: this is all my-flags is allowed to return. */
    List<ContradictionFlag> findByUserIdAndCaseFileIdAndCorrectTrueOrderByCreatedAt(Long userId, Long caseId);
}
