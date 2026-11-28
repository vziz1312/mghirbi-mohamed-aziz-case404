package com.case404.api.service;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import static org.mockito.ArgumentMatchers.any;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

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

/** Unit test: repository, password encoder and JWT service are mocks, so no database is needed. */
@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository repository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtService jwtService;

    @InjectMocks
    private AuthService service;

    private RegisterRequest registerRequest() {
        return new RegisterRequest("holmes", "holmes@baker-street.uk", "elementary-1887");
    }

    private AppUser storedUser() {
        AppUser user = new AppUser();
        user.setUsername("holmes");
        user.setEmail("holmes@baker-street.uk");
        user.setPasswordHash("hashed-password");
        user.setRole(Role.USER);
        return user;
    }

    @Test
    void register_savesHashedPasswordAndUserRole() {
        when(repository.existsByUsername("holmes")).thenReturn(false);
        when(repository.existsByEmail("holmes@baker-street.uk")).thenReturn(false);
        when(passwordEncoder.encode("elementary-1887")).thenReturn("hashed-password");
        when(repository.save(any(AppUser.class))).thenAnswer(call -> call.getArgument(0));

        UserResponse created = service.register(registerRequest());

        ArgumentCaptor<AppUser> saved = ArgumentCaptor.forClass(AppUser.class);
        verify(repository).save(saved.capture());
        assertEquals("hashed-password", saved.getValue().getPasswordHash());
        assertNotEquals("elementary-1887", saved.getValue().getPasswordHash());
        assertEquals(Role.USER, created.role());
        assertEquals("holmes", created.username());
    }

    @Test
    void register_throws_whenUsernameAlreadyTaken() {
        when(repository.existsByUsername("holmes")).thenReturn(true);

        assertThrows(DuplicateUserException.class, () -> service.register(registerRequest()));
        verify(repository, never()).save(any(AppUser.class));
    }

    @Test
    void register_throws_whenEmailAlreadyUsed() {
        when(repository.existsByUsername("holmes")).thenReturn(false);
        when(repository.existsByEmail("holmes@baker-street.uk")).thenReturn(true);

        assertThrows(DuplicateUserException.class, () -> service.register(registerRequest()));
        verify(repository, never()).save(any(AppUser.class));
    }

    @Test
    void login_returnsToken_whenPasswordMatches() {
        AppUser user = storedUser();
        when(repository.findByUsername("holmes")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("elementary-1887", "hashed-password")).thenReturn(true);
        when(jwtService.generateToken(user)).thenReturn("jwt-token");
        when(jwtService.getExpiresInSeconds()).thenReturn(3600L);

        AuthResponse response = service.login(new LoginRequest("holmes", "elementary-1887"));

        assertEquals("jwt-token", response.token());
        assertEquals("Bearer", response.tokenType());
        assertEquals("holmes", response.user().username());
    }

    @Test
    void login_throws_whenPasswordIsWrong() {
        when(repository.findByUsername("holmes")).thenReturn(Optional.of(storedUser()));
        when(passwordEncoder.matches("wrong", "hashed-password")).thenReturn(false);

        assertThrows(InvalidCredentialsException.class,
                () -> service.login(new LoginRequest("holmes", "wrong")));
        verify(jwtService, never()).generateToken(any(AppUser.class));
    }

    @Test
    void login_throws_whenUserDoesNotExist() {
        when(repository.findByUsername("ghost")).thenReturn(Optional.empty());

        assertThrows(InvalidCredentialsException.class,
                () -> service.login(new LoginRequest("ghost", "whatever")));
    }

    @Test
    void me_returnsTheUser() {
        when(repository.findByUsername("holmes")).thenReturn(Optional.of(storedUser()));

        UserResponse me = service.me("holmes");

        assertEquals("holmes@baker-street.uk", me.email());
    }

    @Test
    void me_throws_whenUserWasDeleted() {
        when(repository.findByUsername("ghost")).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.me("ghost"));
    }
}
