package com.case404.api.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.lang.reflect.RecordComponent;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.case404.api.config.SecurityConfig;
import com.case404.api.dto.UpdateProfileRequest;
import com.case404.api.dto.UserResponse;
import com.case404.api.model.AppUser;
import com.case404.api.model.Role;
import com.case404.api.repository.UserRepository;
import com.case404.api.security.JwtService;
import com.case404.api.service.ProfileService;

/** PUT /api/users/me/profile through the real security rules and the real validation, services mocked. */
@WebMvcTest(controllers = ProfileController.class)
@Import(SecurityConfig.class)
class ProfileUpdateEndpointTest {

    private static final String URL = "/api/users/me/profile";

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private ProfileService profileService;
    @MockitoBean
    private JwtService jwtService;
    @MockitoBean
    private UserRepository userRepository;

    @BeforeEach
    void loginAsNora() {
        // The real JwtAuthFilter reads the token, asks the (mock) JwtService and loads the user
        AppUser nora = new AppUser();
        nora.setUsername("nora");
        nora.setRole(Role.USER);
        when(jwtService.extractUsername("tok")).thenReturn(Optional.of("nora"));
        when(userRepository.findByUsername("nora")).thenReturn(Optional.of(nora));
        when(profileService.updateProfile(eq("nora"), any())).thenReturn(
                new UserResponse(10L, "nora", "Nora Vale", "key", "nora@baker-street.uk", Role.USER, Instant.EPOCH));
    }

    private org.springframework.test.web.servlet.ResultActions send(String body, boolean withToken) throws Exception {
        var request = put(URL).contentType(MediaType.APPLICATION_JSON).content(body);
        if (withToken) {
            request.header("Authorization", "Bearer tok");
        }
        return mvc.perform(request);
    }

    @Test
    void anonymous_isRefusedWith401_andTheServiceIsNeverCalled() throws Exception {
        // "{}" on purpose: security runs before validation, so a bad body can not hide a missing 401
        send("{}", false).andExpect(status().isUnauthorized());

        verifyNoInteractions(profileService);
    }

    @Test
    void validBody_returnsTheUpdatedUser_andUsesTheNameFromTheToken() throws Exception {
        send("{\"displayName\":\"Nora Vale\",\"avatar\":\"key\"}", true)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Nora Vale"))
                .andExpect(jsonPath("$.avatar").value("key"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        verify(profileService).updateProfile(eq("nora"), any(UpdateProfileRequest.class));
    }

    @Test
    void displayNameOf40Characters_isAccepted() throws Exception {
        send("{\"displayName\":\"" + "a".repeat(40) + "\",\"avatar\":null}", true).andExpect(status().isOk());
    }

    @Test
    void displayNameOf41Characters_isRefusedWith400_andAnErrorsMap() throws Exception {
        send("{\"displayName\":\"" + "a".repeat(41) + "\",\"avatar\":null}", true)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.displayName").exists());

        verifyNoInteractions(profileService);
    }

    @ParameterizedTest
    @ValueSource(strings = {"bad\\u0000name", "line\\nbreak", "tab\\there", "zero\\u200Bwidth", "rtl\\u202Eoverride",
            "sep\\u2028arator"})
    void controlAndInvisibleCharacters_areRefusedWith400(String escapedJsonText) throws Exception {
        send("{\"displayName\":\"" + escapedJsonText + "\",\"avatar\":null}", true)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.displayName").exists());

        verifyNoInteractions(profileService);
    }

    @Test
    void extraFields_areIgnored_andNeverReachTheService() throws Exception {
        send("{\"displayName\":\"Nora\",\"avatar\":\"key\",\"role\":\"ADMIN\",\"username\":\"root\","
                + "\"email\":\"x@y.z\",\"passwordHash\":\"pwned\",\"id\":1}", true)
                .andExpect(status().isOk());

        ArgumentCaptor<UpdateProfileRequest> captured = ArgumentCaptor.forClass(UpdateProfileRequest.class);
        verify(profileService).updateProfile(eq("nora"), captured.capture());
        assertEquals(new UpdateProfileRequest("Nora", "key"), captured.getValue());
    }

    @Test
    void theRequestType_hasExactlyTwoFields() {
        // If someone adds role, username, email... to the request, this test fails and forces a review
        List<String> fields = Arrays.stream(UpdateProfileRequest.class.getRecordComponents())
                .map(RecordComponent::getName).toList();
        assertEquals(List.of("displayName", "avatar"), fields);
    }
}
