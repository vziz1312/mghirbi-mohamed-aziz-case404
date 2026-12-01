package com.case404.api.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.test.util.ReflectionTestUtils;

import com.case404.api.dto.UpdateProfileRequest;
import com.case404.api.dto.UserResponse;
import com.case404.api.exception.InvalidProfileException;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.model.AppUser;
import com.case404.api.model.AvatarPresets;
import com.case404.api.model.Role;
import com.case404.api.repository.AttemptRepository;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.UserRepository;

/** ProfileService.updateProfile with every repository mocked: nora is the caller, "other" must never be touched. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ProfileUpdateServiceTest {

    @Mock UserRepository userRepository;
    @Mock AttemptRepository attemptRepository;
    @Mock CaseFileRepository caseRepository;

    @InjectMocks ProfileService service;

    private AppUser nora;
    private AppUser other;

    @BeforeEach
    void setUp() {
        nora = user("nora", 10L);
        other = user("other", 11L);
        when(userRepository.findByUsername("nora")).thenReturn(Optional.of(nora));
        when(userRepository.findByUsername("other")).thenReturn(Optional.of(other));
        when(userRepository.save(any(AppUser.class))).thenAnswer(call -> call.getArgument(0));
    }

    private AppUser user(String username, Long id) {
        AppUser u = new AppUser();
        u.setUsername(username);
        u.setEmail(username + "@baker-street.uk");
        u.setPasswordHash("hash-of-" + username);
        u.setRole(Role.USER);
        ReflectionTestUtils.setField(u, "id", id);
        return u;
    }

    @Test
    void savesDisplayNameAndAvatar_andReturnsThem() {
        UserResponse result = service.updateProfile("nora", new UpdateProfileRequest("Nora Vale", "key"));

        assertEquals("Nora Vale", result.displayName());
        assertEquals("key", result.avatar());
        assertEquals("Nora Vale", nora.getDisplayName());
        assertEquals("key", nora.getAvatar());
    }

    @Test
    void displayName_isTrimmed() {
        service.updateProfile("nora", new UpdateProfileRequest("  Nora Vale \t", null));

        assertEquals("Nora Vale", nora.getDisplayName());
    }

    @ParameterizedTest
    @ValueSource(strings = {"", " ", "      "})
    void blankDisplayName_clearsIt(String blank) {
        nora.setDisplayName("Nora Vale");

        service.updateProfile("nora", new UpdateProfileRequest(blank, null));

        assertNull(nora.getDisplayName());
    }

    @Test
    void nullDisplayName_clearsIt() {
        nora.setDisplayName("Nora Vale");

        service.updateProfile("nora", new UpdateProfileRequest(null, null));

        assertNull(nora.getDisplayName());
    }

    @Test
    void nullAvatar_isAccepted_andClearsTheAvatar() {
        nora.setAvatar("fedora");

        service.updateProfile("nora", new UpdateProfileRequest("Nora", null));

        assertNull(nora.getAvatar());
    }

    @Test
    void everyPresetKey_isAccepted() {
        for (String key : AvatarPresets.KEYS) {
            assertEquals(key, service.updateProfile("nora", new UpdateProfileRequest(null, key)).avatar());
        }
    }

    @Test
    void thePresetList_isTheEightAgreedKeys() {
        // The frontend (core/models/avatar.ts) must list exactly the same keys
        assertEquals(java.util.List.of("magnifier", "fedora", "key", "lantern", "keyhole", "pocket-watch",
                "quill", "stamp"), AvatarPresets.KEYS);
    }

    @ParameterizedTest
    @ValueSource(strings = {"not-a-glyph", "", " ", "KEY", "Key", "key ", "../key", "https://evil.example/a.png",
            "<svg onload=alert(1)>"})
    void unknownAvatar_isRefused_withNoSave(String bad) {
        InvalidProfileException ex = assertThrows(InvalidProfileException.class,
                () -> service.updateProfile("nora", new UpdateProfileRequest("Nora", bad)));

        assertEquals("avatar", ex.getField());
        verify(userRepository, never()).save(any());
        assertNull(nora.getAvatar());
        assertNull(nora.getDisplayName());   // nothing was half-applied
    }

    @Test
    void otherUsers_areNeverLoadedOrChanged() {
        other.setDisplayName("Keep Me");
        other.setAvatar("lantern");

        service.updateProfile("nora", new UpdateProfileRequest("Nora Vale", "key"));

        verify(userRepository, never()).findByUsername("other");
        verify(userRepository).save(nora);
        assertEquals("Keep Me", other.getDisplayName());
        assertEquals("lantern", other.getAvatar());
    }

    @Test
    void usernameEmailRoleAndPassword_areNeverChanged() {
        service.updateProfile("nora", new UpdateProfileRequest("Admin Root", "key"));

        assertEquals("nora", nora.getUsername());
        assertEquals("nora@baker-street.uk", nora.getEmail());
        assertEquals(Role.USER, nora.getRole());
        assertEquals("hash-of-nora", nora.getPasswordHash());
    }

    @Test
    void unknownCaller_isNotFound() {
        assertThrows(ResourceNotFoundException.class,
                () -> service.updateProfile("ghost", new UpdateProfileRequest("Ghost", null)));
    }
}
