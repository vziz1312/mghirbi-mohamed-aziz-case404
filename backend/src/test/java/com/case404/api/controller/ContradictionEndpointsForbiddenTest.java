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
import com.case404.api.service.ContradictionService;

/**
 * A logged-in user who is NOT the author gets 403 on the contradiction endpoints, with a plain
 * ProblemDetail and nothing about the pairs. Real security chain, real JwtAuthFilter and real
 * exception handler; only the service (which throws the 403) and the token lookup are mocked.
 */
@WebMvcTest(controllers = ContradictionController.class)
@Import(SecurityConfig.class)
class ContradictionEndpointsForbiddenTest {

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private ContradictionService contradictionService;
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
    void nonAuthor_getContradictions_is403_withNoPairData() throws Exception {
        loginAsMallory();
        when(contradictionService.get(eq(1L), eq("mallory"))).thenThrow(new NotCaseOwnerException());

        String body = mvc.perform(get("/api/cases/1/contradictions").header("Authorization", "Bearer mallory-token"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andReturn().getResponse().getContentAsString().toLowerCase();

        // "contradictions" itself is not listed: the ProblemDetail echoes the request path in "instance"
        for (String word : new String[] {"statementid", "evidenceid", "explanation"}) {
            assertFalse(body.contains(word), "403 body contains \"" + word + "\": " + body);
        }
    }

    @Test
    void nonAuthor_putContradictions_is403() throws Exception {
        loginAsMallory();
        when(contradictionService.put(eq(1L), any(), eq("mallory"))).thenThrow(new NotCaseOwnerException());

        mvc.perform(put("/api/cases/1/contradictions").header("Authorization", "Bearer mallory-token")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"contradictions\":[{\"statementId\":30,\"evidenceId\":11}]}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void put_withoutTheList_is400() throws Exception {
        loginAsMallory();

        mvc.perform(put("/api/cases/1/contradictions").header("Authorization", "Bearer mallory-token")
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
    }
}
