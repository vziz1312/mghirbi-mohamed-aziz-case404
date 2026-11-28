package com.case404.api.repository;

import com.case404.api.model.Suspect;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SuspectRepository extends JpaRepository<Suspect, Long> {

    List<Suspect> findByCaseFileId(Long caseId);
}
