package com.case404.api.repository;

import com.case404.api.model.CaseFile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CaseFileRepository extends JpaRepository<CaseFile, Long> {

    boolean existsByCode(String code);

    boolean existsByCodeAndIdNot(String code, Long id);

    /** Cases written by this user (Spring Data follows case.author.username). */
    List<CaseFile> findByAuthorUsername(String username);
}
