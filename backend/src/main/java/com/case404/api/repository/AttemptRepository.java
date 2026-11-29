package com.case404.api.repository;

import com.case404.api.model.Attempt;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AttemptRepository extends JpaRepository<Attempt, Long> {

    long countByUserIdAndCaseFileId(Long userId, Long caseId);

    boolean existsByUserIdAndCaseFileIdAndCorrectTrue(Long userId, Long caseId);

    /** The attempt that solved the case for this user (there is at most one), with its points. */
    Optional<Attempt> findFirstByUserIdAndCaseFileIdAndCorrectTrue(Long userId, Long caseId);

    List<Attempt> findByUserIdAndCaseFileIdOrderByCreatedAt(Long userId, Long caseId);
}
