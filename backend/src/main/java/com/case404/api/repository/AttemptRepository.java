package com.case404.api.repository;

import com.case404.api.model.Attempt;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AttemptRepository extends JpaRepository<Attempt, Long> {

    long countByUserIdAndCaseFileId(Long userId, Long caseId);

    boolean existsByUserIdAndCaseFileIdAndCorrectTrue(Long userId, Long caseId);

    List<Attempt> findByUserIdAndCaseFileIdOrderByCreatedAt(Long userId, Long caseId);
}
