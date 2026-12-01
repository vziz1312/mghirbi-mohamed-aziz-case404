package com.case404.api.config;

import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.case404.api.controller.CaseController;
import com.case404.api.controller.SolutionController;
import com.case404.api.repository.UserRepository;
import com.case404.api.security.JwtService;
import com.case404.api.service.CaseFileService;
import com.case404.api.service.SolutionService;

/** The solution editor is author-only: an anonymous caller must get 401 before any service runs. */
@WebMvcTest(controllers = {SolutionController.class, CaseController.class})
@Import(SecurityConfig.class)   // the real security rules, not a test copy
class SolutionEndpointsSecurityTest {

    @Autowired
    private MockMvc mvc;

    // Mocks are enough: no database, and a 401 proves the service was never reached
    @MockitoBean
    private SolutionService solutionService;
    @MockitoBean
    private CaseFileService caseService;
    @MockitoBean
    private JwtService jwtService;
    @MockitoBean
    private UserRepository userRepository;

    @ParameterizedTest
    @CsvSource({"GET,/api/cases/1/solution", "PUT,/api/cases/1/solution"})
    void anonymousSolutionAccess_isRefusedWith401(String method, String path) throws Exception {
        // The body is "{}" on purpose: security runs before validation, so a bad body cannot hide a missing 401
        mvc.perform(request(HttpMethod.valueOf(method), path)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());
        verifyNoInteractions(solutionService);
    }

    @Test
    void publicCaseListStaysOpen() throws Exception {
        // The mocked service returns an empty list, so a 200 only proves the request was let through
        mvc.perform(get("/api/cases")).andExpect(status().isOk());
    }
}
