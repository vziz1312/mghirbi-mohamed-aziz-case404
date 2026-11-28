package com.case404.api.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.case404.api.model.AppUser;

public interface UserRepository extends JpaRepository<AppUser, Long> {

    Optional<AppUser> findByUsername(String username);

    boolean existsByUsername(String username);

    boolean existsByEmail(String email);
}
