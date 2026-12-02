package com.case404.api.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.case404.api.config.SecurityConfig;
import com.case404.api.model.AppUser;
import com.case404.api.model.CaseFile;
import com.case404.api.model.Difficulty;
import com.case404.api.model.Evidence;
import com.case404.api.model.HintProgress;
import com.case404.api.model.Role;
import com.case404.api.model.Suspect;
import com.case404.api.repository.AttemptRepository;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.CaseSolutionRepository;
import com.case404.api.repository.EvidenceRepository;
import com.case404.api.repository.HintProgressRepository;
import com.case404.api.repository.UserRepository;
import com.case404.api.security.JwtService;
import com.case404.api.service.CaseFileService;
import com.case404.api.service.CaseOwnership;
import com.case404.api.service.EvidenceService;
import com.case404.api.service.HintService;

/**
 * Shared setup of the HTTP tests for hints and red herrings. Real security chain, real controllers,
 * real services and real exception handler: ONLY the repositories (and the token check) are mocks,
 * backed by objects in memory, so what one request saves the next one reads.
 *
 * The data: case 5, written by alice, playable, with 3 hints; evidence 10 is a red herring and
 * evidence 11 is not. bob is a player, root is an ADMIN.
 */
@WebMvcTest(controllers = {HintController.class, EvidenceController.class, CaseController.class})
@Import({SecurityConfig.class, HintService.class, EvidenceService.class, CaseFileService.class,
        CaseOwnership.class})
abstract class HintsAndHerringHttpSetup {

    static final List<String> HINTS = List.of("secret-alpha", "secret-bravo", "secret-charlie");

    @Autowired
    MockMvc mvc;

    @MockitoBean
    CaseFileRepository cases;
    @MockitoBean
    UserRepository users;
    @MockitoBean
    CaseSolutionRepository solutions;
    @MockitoBean
    AttemptRepository attempts;
    @MockitoBean
    HintProgressRepository progresses;
    @MockitoBean
    EvidenceRepository evidence;
    @MockitoBean
    JwtService jwtService;

    CaseFile caseFile;
    /** Revealed hints per user id: the "hint_progress table". */
    final Map<Long, HintProgress> progressRows = new HashMap<>();
    /** Cases bob has solved. */
    final Set<Long> solvedByBob = new HashSet<>();

    @BeforeEach
    void seed() {
        progressRows.clear();
        solvedByBob.clear();
        AppUser alice = account(1L, "alice", Role.USER);
        account(2L, "bob", Role.USER);
        account(3L, "root", Role.ADMIN);

        caseFile = new CaseFile();
        ReflectionTestUtils.setField(caseFile, "id", 5L);
        caseFile.setCode("005");
        caseFile.setTitle("The Silent Clock");
        caseFile.setDifficulty(Difficulty.EASY);
        caseFile.setAuthor(alice);
        caseFile.getSuspects().addAll(List.of(new Suspect(), new Suspect()));
        Evidence herring = item(10L, "E01", true);
        Evidence real = item(11L, "E02", false);
        caseFile.getEvidence().addAll(List.of(herring, real));
        caseFile.replaceHints(HINTS);

        when(cases.findById(5L)).thenReturn(Optional.of(caseFile));
        when(cases.findAll()).thenReturn(List.of(caseFile));
        when(cases.countHints(5L)).thenAnswer(call -> (long) caseFile.getHints().size());
        when(cases.countHintsPerCase()).thenAnswer(call -> hintCounts());
        when(solutions.existsByCaseFileId(5L)).thenReturn(true);
        when(solutions.findCaseIdsWithSolution()).thenReturn(List.of(5L));

        when(evidence.findByCaseFileIdOrderByCode(5L)).thenReturn(List.of(herring, real));
        when(evidence.findById(10L)).thenReturn(Optional.of(herring));
        when(evidence.save(any(Evidence.class))).thenAnswer(call -> call.getArgument(0));

        when(attempts.findSolvedCaseIds(2L)).thenAnswer(call -> new HashSet<>(solvedByBob));
        when(attempts.existsByUserIdAndCaseFileIdAndCorrectTrue(eq(2L), eq(5L)))
                .thenAnswer(call -> solvedByBob.contains(5L));

        when(progresses.findByUserIdAndCaseFileId(anyLong(), eq(5L)))
                .thenAnswer(call -> Optional.ofNullable(progressRows.get(call.<Long>getArgument(0))));
        when(progresses.save(any(HintProgress.class))).thenAnswer(call -> {
            HintProgress saved = call.getArgument(0);
            progressRows.put(saved.getUser().getId(), saved);
            return saved;
        });
    }

    private List<CaseFileRepository.HintCount> hintCounts() {
        List<CaseFileRepository.HintCount> rows = new ArrayList<>();
        if (!caseFile.getHints().isEmpty()) {
            rows.add(new CaseFileRepository.HintCount() {
                public Long getCaseId() { return 5L; }
                public long getTotal() { return caseFile.getHints().size(); }
            });
        }
        return rows;
    }

    /** A user the real JwtAuthFilter accepts with "Bearer <name>-token". */
    private AppUser account(Long id, String name, Role role) {
        AppUser user = new AppUser();
        ReflectionTestUtils.setField(user, "id", id);
        user.setUsername(name);
        user.setEmail(name + "@example.com");
        user.setPasswordHash("hash");
        user.setRole(role);
        when(jwtService.extractUsername(name + "-token")).thenReturn(Optional.of(name));
        when(users.findByUsername(name)).thenReturn(Optional.of(user));
        return user;
    }

    private Evidence item(Long id, String code, boolean redHerring) {
        Evidence e = new Evidence();
        ReflectionTestUtils.setField(e, "id", id);
        e.setCaseFile(caseFile);
        e.setCode(code);
        e.setName("Item " + code);
        e.setRedHerring(redHerring);
        return e;
    }

    /** Adds the token of this user; null means anonymous. */
    static MockHttpServletRequestBuilder as(String name, MockHttpServletRequestBuilder request) {
        return name == null ? request : request.header(HttpHeaders.AUTHORIZATION, "Bearer " + name + "-token");
    }

    static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request, String body) {
        return request.contentType(MediaType.APPLICATION_JSON).content(body);
    }
}
