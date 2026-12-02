package com.case404.api.repository;

import com.case404.api.model.CaseFile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CaseFileRepository extends JpaRepository<CaseFile, Long> {

    boolean existsByCode(String code);

    Optional<CaseFile> findByCode(String code);

    boolean existsByCodeAndIdNot(String code, Long id);

    /** Cases written by this user (Spring Data follows case.author.username). */
    List<CaseFile> findByAuthorUsername(String username);

    /** How many cases this user wrote (for the profile: a count, not the rows). */
    long countByAuthorUsername(String username);

    /** One row of the query below. */
    interface HintCount {
        Long getCaseId();
        long getTotal();
    }

    /**
     * How many hints each case has, in ONE query for the whole list (no query per case).
     * Counts only: the hint texts are never loaded. A case with no hint has no row.
     */
    @Query("select c.id as caseId, count(h) as total from CaseFile c join c.hints h group by c.id")
    List<HintCount> countHintsPerCase();

    /** The same count for a single case. */
    @Query("select count(h) from CaseFile c join c.hints h where c.id = :caseId")
    long countHints(@Param("caseId") Long caseId);
}
