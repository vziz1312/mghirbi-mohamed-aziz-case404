package com.case404.api.controller;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.case404.api.config.SecurityConfig;
import com.case404.api.exception.NotCaseOwnerException;
import com.case404.api.model.AppUser;
import com.case404.api.model.Role;
import com.case404.api.repository.UserRepository;
import com.case404.api.security.JwtService;
import com.case404.api.service.SolutionService;

/**
 * A logged-in user who is NOT the author gets 403 on the solution endpoints, and the body is a
 * plain ProblemDetail with nothing from the solution. Real security chain, real JwtAuthFilter and
 * real exception handler; only the service (which throws the 403) and the token lookup are mocked.
 */
@WebMvcTest(controllers = SolutionController.class)
@Import(SecurityConfig.class)
class SolutionEndpointsForbiddenTest {

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private SolutionService solutionService;
    @MockitoBean
    private JwtService jwtService;
    @MockitoBean
    private UserRepository userRepository;

    /** Makes the real JwtAuthFilter accept "Bearer mallory-token" as the user mallory. */
    private void loginAsMallory() {
        AppUser mallory = new AppUser();
        mallory.setUsername("mallory");
        mallory.setEmail("mallory@example.com");
        mallory.setPasswordHash("hash");
        mallory.setRole(Role.USER);
        when(jwtService.extractUsername("mallory-token")).thenReturn(Optional.of("mallory"));
        when(userRepository.findByUsername("mallory")).thenReturn(Optional.of(mallory));
    }

    @Test
    void nonAuthor_getSolution_is403_withNoSolutionData() throws Exception {
        loginAsMallory();
        when(solutionService.get(eq(1L), eq("mallory"))).thenThrow(new NotCaseOwnerException());

        String body = mvc.perform(get("/api/cases/1/solution").header("Authorization", "Bearer mallory-token"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andReturn().getResponse().getContentAsString().toLowerCase();

        for (String word : new String[] {"culprit", "explanation", "keyevidence", "playable", "missing"}) {
            assertFalse(body.contains(word), "403 body contains \"" + word + "\": " + body);
        }
    }

    @Test
    void nonAuthor_putSolution_is403() throws Exception {
        loginAsMallory();
        when(solutionService.put(eq(1L), any(), eq("mallory"))).thenThrow(new NotCaseOwnerException());

        mvc.perform(put("/api/cases/1/solution").header("Authorization", "Bearer mallory-token")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"culpritSuspectId\":1,\"keyEvidenceIds\":[10],\"explanation\":\"x\"}"))
                .andExpect(status().isForbidden());
    }
}
