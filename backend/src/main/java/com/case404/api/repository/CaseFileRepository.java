package com.case404.api.repository;

import com.case404.api.model.CaseFile;
import org.springframework.data.jpa.repository.JpaRepository;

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
}
