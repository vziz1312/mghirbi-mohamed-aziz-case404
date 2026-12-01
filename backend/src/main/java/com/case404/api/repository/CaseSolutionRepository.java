package com.case404.api.repository;

import com.case404.api.model.CaseSolution;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface CaseSolutionRepository extends JpaRepository<CaseSolution, Long> {

    Optional<CaseSolution> findByCaseFileId(Long caseId);

    /** Cheap check for the "playable" flag: does not load the solution itself. */
    boolean existsByCaseFileId(Long caseId);

    /** Ids of all cases that have a solution: one query for a whole list, so no N+1. Ids only, never the content. */
    @Query("select s.caseFile.id from CaseSolution s")
    List<Long> findCaseIdsWithSolution();
}
