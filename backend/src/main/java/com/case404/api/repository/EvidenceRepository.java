package com.case404.api.repository;

import com.case404.api.model.Evidence;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface EvidenceRepository extends JpaRepository<Evidence, Long> {

    List<Evidence> findByCaseFileIdOrderByCode(Long caseId);
}
