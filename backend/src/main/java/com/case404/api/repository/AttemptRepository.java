package com.case404.api.repository;

import com.case404.api.model.Attempt;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.Set;

public interface AttemptRepository extends JpaRepository<Attempt, Long> {

    long countByUserIdAndCaseFileId(Long userId, Long caseId);

    boolean existsByUserIdAndCaseFileIdAndCorrectTrue(Long userId, Long caseId);

    /** The attempt that solved the case for this user (there is at most one), with its points. */
    Optional<Attempt> findFirstByUserIdAndCaseFileIdAndCorrectTrue(Long userId, Long caseId);

    List<Attempt> findByUserIdAndCaseFileIdOrderByCreatedAt(Long userId, Long caseId);

    /**
     * Every correct attempt of one user, oldest first, with its case loaded in the same query
     * (otherwise the profile would run one extra query per solved case).
     */
    @EntityGraph(attributePaths = "caseFile")
    List<Attempt> findByUserIdAndCorrectTrueOrderByCreatedAt(Long userId);

    /** The ids of every case this user has solved, in one query (used to show red herrings). */
    @Query("select a.caseFile.id from Attempt a where a.user.id = :userId and a.correct = true")
    Set<Long> findSolvedCaseIds(@Param("userId") Long userId);
}
