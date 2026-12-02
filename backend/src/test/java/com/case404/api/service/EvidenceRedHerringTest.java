package com.case404.api.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import com.case404.api.dto.EvidenceRequest;
import com.case404.api.dto.EvidenceResponse;
import com.case404.api.model.AppUser;
import com.case404.api.model.CaseFile;
import com.case404.api.model.Evidence;
import com.case404.api.model.Role;
import com.case404.api.repository.AttemptRepository;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.CaseSolutionRepository;
import com.case404.api.repository.EvidenceRepository;
import com.case404.api.repository.UserRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

/** Who sees redHerring: the author, an ADMIN, and a player who solved the case. Nobody else. */
@ExtendWith(MockitoExtension.class)
class EvidenceRedHerringTest {

    @Mock
    private EvidenceRepository evidence;
    @Mock
    private CaseFileRepository cases;
    @Mock
    private CaseSolutionRepository solutions;
    @Mock
    private UserRepository users;
    @Mock
    private AttemptRepository attempts;

    private EvidenceService service;
    private Evidence herring;

    @BeforeEach
    void setUp() {
        service = new EvidenceService(evidence, cases, solutions, new CaseOwnership(users), users, attempts);

        CaseFile caseFile = new CaseFile();
        ReflectionTestUtils.setField(caseFile, "id", 5L);
        caseFile.setAuthor(user(1L, "alice", Role.USER));
        herring = item(caseFile, true);
        Evidence real = item(caseFile, false);

        user(2L, "bob", Role.USER);
        user(3L, "root", Role.ADMIN);
        lenient().when(evidence.findByCaseFileIdOrderByCode(5L)).thenReturn(List.of(herring, real));
        lenient().when(evidence.findById(10L)).thenReturn(Optional.of(herring));
        lenient().when(evidence.save(any(Evidence.class))).thenAnswer(call -> call.getArgument(0));
    }

    private AppUser user(Long id, String username, Role role) {
        AppUser u = new AppUser();
        ReflectionTestUtils.setField(u, "id", id);
        u.setUsername(username);
        u.setRole(role);
        lenient().when(users.findByUsername(username)).thenReturn(Optional.of(u));
        return u;
    }

    private Evidence item(CaseFile caseFile, boolean redHerring) {
        Evidence e = new Evidence();
        e.setCaseFile(caseFile);
        e.setCode("E01");
        e.setName("Item");
        e.setRedHerring(redHerring);
        return e;
    }

    private List<Boolean> flagsSeenBy(String viewer) {
        return service.findAll(5L, viewer).stream().map(EvidenceResponse::redHerring).toList();
    }

    @Test
    void hidden_fromAnonymous() {
        service.findAll(5L, null).forEach(r -> assertNull(r.redHerring()));
        assertNull(service.findById(10L, null).redHerring());
    }

    @Test
    void hidden_fromAPlayerWhoHasNotSolved_andAbsentFromTheJson() throws JsonProcessingException {
        when(attempts.findSolvedCaseIds(2L)).thenReturn(Set.of(99L));   // solved another case only

        List<EvidenceResponse> seen = service.findAll(5L, "bob");

        seen.forEach(r -> assertNull(r.redHerring()));
        assertNull(service.findById(10L, "bob").redHerring());
        assertFalse(new ObjectMapper().writeValueAsString(seen).contains("redHerring"));
    }

    @Test
    void visible_toAPlayerAfterSolving() {
        when(attempts.findSolvedCaseIds(2L)).thenReturn(Set.of(5L));

        assertTrue(service.findById(10L, "bob").redHerring());
        assertEquals(List.of(true, false), flagsSeenBy("bob"));
    }

    @Test
    void visible_toTheAuthorAndAnAdmin() {
        assertEquals(List.of(true, false), flagsSeenBy("alice"));
        assertEquals(List.of(true, false), flagsSeenBy("root"));
    }

    @Test
    void solvedCases_areReadOncePerRequest_notOncePerItem() {
        flagsSeenBy("bob");   // two items

        verify(attempts, times(1)).findSolvedCaseIds(2L);
        verify(users, times(1)).findByUsername("bob");
    }

    @Test
    void update_withoutTheField_keepsTheCurrentValue() {
        service.update(10L, new EvidenceRequest(5L, "E01", "Renamed", null, null, null), "alice");

        assertTrue(herring.isRedHerring());
    }

    @Test
    void update_withFalse_clearsIt() {
        service.update(10L, new EvidenceRequest(5L, "E01", "Item", null, null, false), "alice");

        assertFalse(herring.isRedHerring());
    }

    @Test
    void aNullColumnValue_readsAsFalse() {
        ReflectionTestUtils.setField(herring, "redHerring", null);   // a row without a value

        assertFalse(herring.isRedHerring());
        assertEquals(false, service.findById(10L, "alice").redHerring());
    }
}
