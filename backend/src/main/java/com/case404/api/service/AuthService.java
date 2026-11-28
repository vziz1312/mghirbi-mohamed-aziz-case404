package com.case404.api.service;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.case404.api.dto.AuthResponse;
import com.case404.api.dto.LoginRequest;
import com.case404.api.dto.RegisterRequest;
import com.case404.api.dto.UserResponse;
import com.case404.api.exception.DuplicateUserException;
import com.case404.api.exception.InvalidCredentialsException;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.model.AppUser;
import com.case404.api.model.Role;
import com.case404.api.repository.UserRepository;
import com.case404.api.security.JwtService;

@Service
public class AuthService {

    private final UserRepository repository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(UserRepository repository, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.repository = repository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    public UserResponse register(RegisterRequest request) {
        if (repository.existsByUsername(request.username())) {
            throw new DuplicateUserException("Username '" + request.username() + "' is already taken");
        }
        if (repository.existsByEmail(request.email())) {
            throw new DuplicateUserException("Email '" + request.email() + "' is already registered");
        }
        AppUser user = new AppUser();
        user.setUsername(request.username());
        user.setEmail(request.email());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole(Role.USER);   // nobody can make themselves ADMIN through the API
        return UserResponse.from(repository.save(user));
    }

    public AuthResponse login(LoginRequest request) {
        // Same error for "unknown user" and "wrong password", so attackers learn nothing
        AppUser user = repository.findByUsername(request.username())
                .filter(found -> passwordEncoder.matches(request.password(), found.getPasswordHash()))
                .orElseThrow(InvalidCredentialsException::new);
        return new AuthResponse(jwtService.generateToken(user), "Bearer",
                jwtService.getExpiresInSeconds(), UserResponse.from(user));
    }

    public UserResponse me(String username) {
        return repository.findByUsername(username)
                .map(UserResponse::from)
                .orElseThrow(() -> new ResourceNotFoundException("User '" + username + "' not found"));
    }
}
