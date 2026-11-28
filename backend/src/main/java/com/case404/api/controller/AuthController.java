package com.case404.api.controller;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.case404.api.dto.AuthResponse;
import com.case404.api.dto.LoginRequest;
import com.case404.api.dto.RegisterRequest;
import com.case404.api.dto.UserResponse;
import com.case404.api.service.AuthService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/auth")
@Tag(name = "Authentication", description = "Create an account, log in and get the current user")
public class AuthController {

    private final AuthService service;

    public AuthController(AuthService service) {
        this.service = service;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create an account",
            description = "Registers a new user with the USER role. Username and email must be unique.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Account created"),
            @ApiResponse(responseCode = "400", description = "Validation error (see the errors field)"),
            @ApiResponse(responseCode = "409", description = "Username or email already used")
    })
    public UserResponse register(@Valid @RequestBody RegisterRequest request) {
        return service.register(request);
    }

    @PostMapping("/login")
    @Operation(summary = "Log in",
            description = "Checks the credentials and returns a JWT. Send it as 'Authorization: Bearer <token>'.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Logged in, token returned"),
            @ApiResponse(responseCode = "400", description = "Validation error (see the errors field)"),
            @ApiResponse(responseCode = "401", description = "Wrong username or password")
    })
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        return service.login(request);
    }

    @GetMapping("/me")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "Current user", description = "Returns the account that owns the token.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "The logged-in user"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token")
    })
    public UserResponse me(@Parameter(hidden = true) Authentication authentication) {
        return service.me(authentication.getName());
    }
}
