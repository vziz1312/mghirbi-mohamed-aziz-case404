package com.case404.api.repository;

import com.case404.api.model.SuspectReaction;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface SuspectReactionRepository extends JpaRepository<SuspectReaction, Long> {

    Optional<SuspectReaction> findBySuspectIdAndEvidenceId(Long suspectId, Long evidenceId);
}
