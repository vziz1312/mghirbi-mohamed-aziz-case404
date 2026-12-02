package com.case404.api.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.case404.api.model.HintProgress;

public interface HintProgressRepository extends JpaRepository<HintProgress, Long> {

    /** At most one row: (user, case) is unique. */
    Optional<HintProgress> findByUserIdAndCaseFileId(Long userId, Long caseId);
}
