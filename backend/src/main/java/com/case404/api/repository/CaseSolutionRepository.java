package com.case404.api.repository;

import com.case404.api.model.CaseSolution;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CaseSolutionRepository extends JpaRepository<CaseSolution, Long> {

    Optional<CaseSolution> findByCaseFileId(Long caseId);
}
