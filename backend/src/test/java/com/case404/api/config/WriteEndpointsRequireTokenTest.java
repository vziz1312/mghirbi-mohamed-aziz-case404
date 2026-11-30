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

import com.case404.api.controller.EvidenceController;
import com.case404.api.controller.SuspectController;
import com.case404.api.repository.UserRepository;
import com.case404.api.security.JwtService;
import com.case404.api.service.EvidenceService;
import com.case404.api.service.SuspectService;

/** Anonymous writes on suspects and evidence must be refused with 401 before reaching any service. */
@WebMvcTest(controllers = {SuspectController.class, EvidenceController.class})
@Import(SecurityConfig.class)   // the real security rules, not a test copy
class WriteEndpointsRequireTokenTest {

    @Autowired
    private MockMvc mvc;

    // The controllers and the security filter need these beans; mocks are enough (no database)
    @MockitoBean
    private SuspectService suspectService;
    @MockitoBean
    private EvidenceService evidenceService;
    @MockitoBean
    private JwtService jwtService;
    @MockitoBean
    private UserRepository userRepository;

    @ParameterizedTest
    @CsvSource({
            "POST,/api/suspects", "PUT,/api/suspects/1", "DELETE,/api/suspects/1",
            "POST,/api/evidence", "PUT,/api/evidence/1", "DELETE,/api/evidence/1"
    })
    void anonymousWrite_isRefusedWith401(String method, String path) throws Exception {
        // The body is "{}" on purpose: security runs before validation, so a bad body cannot hide a missing 401
        mvc.perform(request(HttpMethod.valueOf(method), path)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());
        verifyNoInteractions(suspectService, evidenceService);   // the service was never reached
    }

    @Test
    void readingStaysPublic() throws Exception {
        // The mocked services return empty lists, so a 200 only proves the request was let through
        mvc.perform(get("/api/suspects")).andExpect(status().isOk());
        mvc.perform(get("/api/evidence")).andExpect(status().isOk());
    }
}
