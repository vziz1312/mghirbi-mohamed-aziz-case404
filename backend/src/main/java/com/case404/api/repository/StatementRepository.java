package com.case404.api.repository;

import com.case404.api.model.Statement;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StatementRepository extends JpaRepository<Statement, Long> {

    List<Statement> findBySuspectIdOrderByPosition(Long suspectId);
}
