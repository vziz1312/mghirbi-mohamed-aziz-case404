package com.case404.api.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import com.case404.api.dto.ContradictionPair;
import com.case404.api.dto.ContradictionsRequest;
import com.case404.api.dto.ContradictionsResponse;
import com.case404.api.exception.AccusationRefusedException;
import com.case404.api.exception.NotCaseOwnerException;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.model.AppUser;
import com.case404.api.model.CaseFile;
import com.case404.api.model.Evidence;
import com.case404.api.model.PlayableRule;
import com.case404.api.model.Role;
import com.case404.api.model.Statement;
import com.case404.api.model.StatementContradiction;
import com.case404.api.model.Suspect;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.EvidenceRepository;
import com.case404.api.repository.StatementContradictionRepository;
import com.case404.api.repository.StatementRepository;
import com.case404.api.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * The contradiction editor: only the author (or an ADMIN) reads or writes the pairs, every id must
 * belong to THIS case, and the replace works by difference. Repositories are mocks; CaseOwnership is
 * the real class. Entities have no id setter, so ids are set by reflection (as the database would).
 */
@ExtendWith(MockitoExtension.class)
class ContradictionServiceTest {

    private static final long CASE_ID = 7L;
    private static final long OTHER_CASE_ID = 8L;

    @Mock
    private CaseFileRepository cases;
    @Mock
    private StatementRepository statements;
    @Mock
    private EvidenceRepository evidence;
    @Mock
    private StatementContradictionRepository contradictions;
    @Mock
    private UserRepository userRepository;

    private ContradictionService service;

    @BeforeEach
    void setUp() {
        service = new ContradictionService(cases, statements, evidence, contradictions,
                new CaseOwnership(userRepository));
    }

    // ---- helpers ----

    private AppUser author(String username) {
        AppUser u = new AppUser();
        u.setUsername(username);
        u.setEmail(username + "@example.com");
        u.setPasswordHash("hash-of-" + username);
        u.setRole(Role.USER);
        return u;
    }

    /** The user doing the request: CaseOwnership looks THIS one up, as the JWT filter would have. */
    private AppUser known(String username, Role role) {
        AppUser u = author(username);
        u.setRole(role);
        when(userRepository.findByUsername(username)).thenReturn(Optional.of(u));
        return u;
    }

    private CaseFile caseWithId(long id, AppUser author) {
        CaseFile c = new CaseFile();
        ReflectionTestUtils.setField(c, "id", id);
        c.setCode("00" + id);
        c.setAuthor(author);
        return c;
    }

    private Suspect suspectIn(CaseFile c, long id) {
        Suspect s = new Suspect();
        ReflectionTestUtils.setField(s, "id", id);
        s.setCaseFile(c);
        c.getSuspects().add(s);
        return s;
    }

    private Statement statementOf(Suspect suspect, long id) {
        Statement st = new Statement();
        ReflectionTestUtils.setField(st, "id", id);
        st.setSuspect(suspect);
        st.setText("Sentence " + id);
        suspect.getStatements().add(st);
        return st;
    }

    private Evidence evidenceIn(CaseFile c, long id) {
        Evidence e = new Evidence();
        ReflectionTestUtils.setField(e, "id", id);
        e.setCaseFile(c);
        c.getEvidence().add(e);
        return e;
    }

    private StatementContradiction row(Statement s, Evidence e, String explanation) {
        StatementContradiction row = new StatementContradiction();
        row.setStatement(s);
        row.setEvidence(e);
        row.setExplanation(explanation);
        return row;
    }

    private ContradictionsRequest request(ContradictionPair... pairs) {
        return new ContradictionsRequest(List.of(pairs));
    }

    private ContradictionPair pair(long statementId, long evidenceId) {
        return new ContradictionPair(statementId, evidenceId);
    }

    // ---- GET ----

    @Test
    void get_unknownCase_is404_beforeAnyOwnershipCheck() {
        when(cases.findById(CASE_ID)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.get(CASE_ID, "alice"));

        verifyNoInteractions(userRepository, contradictions);
    }

    @Test
    void get_nonAuthor_is403_andThePairsAreNeverRead() {
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(caseWithId(CASE_ID, author("alice"))));
        known("mallory", Role.USER);

        assertThrows(NotCaseOwnerException.class, () -> service.get(CASE_ID, "mallory"));

        verifyNoInteractions(contradictions);
    }

    @Test
    void get_caseWithNoAuthor_isAdminOnly() {
        known("alice", Role.USER);
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(caseWithId(CASE_ID, null)));

        assertThrows(NotCaseOwnerException.class, () -> service.get(CASE_ID, "alice"));
    }

    @Test
    void get_returnsTheSavedPairs_sorted_andWithoutTheExplanation() throws Exception {
        AppUser alice = known("alice", Role.USER);
        CaseFile c = caseWithId(CASE_ID, alice);
        Suspect suspect = suspectIn(c, 1L);
        Statement s31 = statementOf(suspect, 31L);
        Statement s30 = statementOf(suspect, 30L);
        Evidence e12 = evidenceIn(c, 12L);
        Evidence e11 = evidenceIn(c, 11L);
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(c));
        when(contradictions.findByStatement_Suspect_CaseFile_Id(CASE_ID)).thenReturn(List.of(
                row(s31, e11, "SECRET-EXPLANATION-A"), row(s30, e12, "SECRET-EXPLANATION-B"),
                row(s30, e11, "SECRET-EXPLANATION-C")));

        ContradictionsResponse response = service.get(CASE_ID, "alice");

        assertEquals(List.of(pair(30, 11), pair(30, 12), pair(31, 11)), response.contradictions());
        // Leak guard: the stored explanation of a seeded pair must not appear in what the author receives
        String json = new ObjectMapper().writeValueAsString(response).toLowerCase();
        assertFalse(json.contains("explanation"), json);
        assertFalse(json.contains("secret"), json);
    }

    @Test
    void get_noPairYet_returnsAnEmptyList_not404() {
        AppUser alice = known("alice", Role.USER);
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(caseWithId(CASE_ID, alice)));
        when(contradictions.findByStatement_Suspect_CaseFile_Id(CASE_ID)).thenReturn(List.of());

        assertTrue(service.get(CASE_ID, "alice").contradictions().isEmpty());
    }

    // ---- PUT: who, and in which order ----

    @Test
    void put_unknownCase_is404() {
        when(cases.findById(CASE_ID)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.put(CASE_ID, request(pair(30, 11)), "alice"));

        verifyNoInteractions(userRepository, statements, evidence, contradictions);
    }

    @Test
    void put_nonAuthor_is403_beforeAnyIdIsChecked_andNothingIsChanged() {
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(caseWithId(CASE_ID, author("alice"))));
        known("mallory", Role.USER);

        assertThrows(NotCaseOwnerException.class, () -> service.put(CASE_ID, request(pair(30, 11)), "mallory"));

        // Ids are not even looked up, so a stranger cannot probe which ids exist
        verifyNoInteractions(statements, evidence, contradictions);
    }

    @Test
    void put_caseWithNoAuthor_isAdminOnly() {
        known("alice", Role.USER);
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(caseWithId(CASE_ID, null)));

        assertThrows(NotCaseOwnerException.class, () -> service.put(CASE_ID, request(pair(30, 11)), "alice"));

        verifyNoInteractions(statements, evidence, contradictions);
    }

    // ---- PUT: ids that do not belong to this case ----

    @Test
    void put_statementFromAnotherCase_is400_andNothingIsChanged() {
        AppUser alice = known("alice", Role.USER);
        CaseFile mine = caseWithId(CASE_ID, alice);
        CaseFile other = caseWithId(OTHER_CASE_ID, alice);
        Statement foreign = statementOf(suspectIn(other, 2L), 99L);
        Evidence mineE = evidenceIn(mine, 11L);
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(mine));
        when(statements.findAllById(Set.of(99L))).thenReturn(List.of(foreign));
        // The evidence is valid on purpose, so ONLY the foreign statement can cause the 400. Lenient: the
        // statement check throws first, so this lookup is never reached unless that check is broken.
        lenient().when(evidence.findAllById(Set.of(11L))).thenReturn(List.of(mineE));

        AccusationRefusedException ex = assertThrows(AccusationRefusedException.class,
                () -> service.put(CASE_ID, request(pair(99, 11)), "alice"));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        verify(contradictions, never()).deleteAll(any());
        verify(contradictions, never()).saveAll(any());
    }

    @Test
    void put_evidenceFromAnotherCase_is400_andNothingIsChanged() {
        AppUser alice = known("alice", Role.USER);
        CaseFile mine = caseWithId(CASE_ID, alice);
        CaseFile other = caseWithId(OTHER_CASE_ID, alice);
        Statement mineS = statementOf(suspectIn(mine, 1L), 30L);
        Evidence foreign = evidenceIn(other, 77L);
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(mine));
        when(statements.findAllById(Set.of(30L))).thenReturn(List.of(mineS));
        when(evidence.findAllById(Set.of(77L))).thenReturn(List.of(foreign));

        AccusationRefusedException ex = assertThrows(AccusationRefusedException.class,
                () -> service.put(CASE_ID, request(pair(30, 77)), "alice"));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        verify(contradictions, never()).deleteAll(any());
        verify(contradictions, never()).saveAll(any());
    }

    @Test
    void put_idThatDoesNotExist_is400_forTheStatementAndForTheEvidence() {
        AppUser alice = known("alice", Role.USER);
        CaseFile mine = caseWithId(CASE_ID, alice);
        Statement mineS = statementOf(suspectIn(mine, 1L), 30L);
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(mine));
        when(statements.findAllById(Set.of(555L))).thenReturn(List.of());          // statement 555 does not exist
        when(statements.findAllById(Set.of(30L))).thenReturn(List.of(mineS));
        when(evidence.findAllById(Set.of(666L))).thenReturn(List.of());            // evidence 666 does not exist

        AccusationRefusedException badStatement = assertThrows(AccusationRefusedException.class,
                () -> service.put(CASE_ID, request(pair(555, 11)), "alice"));
        AccusationRefusedException badEvidence = assertThrows(AccusationRefusedException.class,
                () -> service.put(CASE_ID, request(pair(30, 666)), "alice"));

        assertEquals(HttpStatus.BAD_REQUEST, badStatement.getStatus());
        assertEquals(HttpStatus.BAD_REQUEST, badEvidence.getStatus());
    }

    /** The author must not be able to tell "exists in another case" from "does not exist" by the answer. */
    @Test
    void put_missingAndForeignIds_giveTheSame400_withTheSameMessage() {
        AppUser alice = known("alice", Role.USER);
        CaseFile mine = caseWithId(CASE_ID, alice);
        CaseFile other = caseWithId(OTHER_CASE_ID, alice);
        Statement mineS = statementOf(suspectIn(mine, 1L), 30L);
        Statement foreignS = statementOf(suspectIn(other, 2L), 99L);
        Evidence foreignE = evidenceIn(other, 77L);
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(mine));
        when(statements.findAllById(Set.of(99L))).thenReturn(List.of(foreignS));    // another case
        when(statements.findAllById(Set.of(555L))).thenReturn(List.of());           // nowhere
        when(statements.findAllById(Set.of(30L))).thenReturn(List.of(mineS));
        when(evidence.findAllById(Set.of(77L))).thenReturn(List.of(foreignE));      // another case
        when(evidence.findAllById(Set.of(666L))).thenReturn(List.of());             // nowhere

        List<AccusationRefusedException> all = List.of(
                assertThrows(AccusationRefusedException.class, () -> service.put(CASE_ID, request(pair(99, 11)), "alice")),
                assertThrows(AccusationRefusedException.class, () -> service.put(CASE_ID, request(pair(555, 11)), "alice")),
                assertThrows(AccusationRefusedException.class, () -> service.put(CASE_ID, request(pair(30, 77)), "alice")),
                assertThrows(AccusationRefusedException.class, () -> service.put(CASE_ID, request(pair(30, 666)), "alice")));

        for (AccusationRefusedException ex : all) {
            assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
            assertEquals(ContradictionService.NOT_IN_THIS_CASE, ex.getMessage());
        }
    }

    @Test
    void put_samePairTwice_is400_andNothingIsChanged() {
        AppUser alice = known("alice", Role.USER);
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(caseWithId(CASE_ID, alice)));

        AccusationRefusedException ex = assertThrows(AccusationRefusedException.class,
                () -> service.put(CASE_ID, request(pair(30, 11), pair(30, 11)), "alice"));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        verify(contradictions, never()).deleteAll(any());
        verify(contradictions, never()).saveAll(any());
    }

    // ---- PUT: replacing by difference ----

    @Test
    void put_firstTime_createsTheRows_withAnEmptyExplanation() {
        AppUser alice = known("alice", Role.USER);
        CaseFile c = caseWithId(CASE_ID, alice);
        Suspect suspect = suspectIn(c, 1L);
        Statement s30 = statementOf(suspect, 30L);
        Evidence e11 = evidenceIn(c, 11L);
        Evidence e12 = evidenceIn(c, 12L);
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(c));
        when(statements.findAllById(Set.of(30L))).thenReturn(List.of(s30));
        when(evidence.findAllById(Set.of(11L, 12L))).thenReturn(List.of(e11, e12));
        when(contradictions.findByStatement_Suspect_CaseFile_Id(CASE_ID)).thenReturn(List.of());

        ContradictionsResponse response = service.put(CASE_ID, request(pair(30, 12), pair(30, 11)), "alice");

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<StatementContradiction>> added = ArgumentCaptor.forClass(List.class);
        verify(contradictions).saveAll(added.capture());
        assertEquals(2, added.getValue().size());
        for (StatementContradiction saved : added.getValue()) {
            assertSame(s30, saved.getStatement());
            assertEquals("", saved.getExplanation());
        }
        assertEquals(List.of(pair(30, 11), pair(30, 12)), response.contradictions());   // sorted
    }

    @Test
    void put_removesThePairsThatAreGone_andKeepsTheOnesThatStay_withTheirExplanation() {
        AppUser alice = known("alice", Role.USER);
        CaseFile c = caseWithId(CASE_ID, alice);
        Suspect suspect = suspectIn(c, 1L);
        Statement s30 = statementOf(suspect, 30L);
        Evidence e11 = evidenceIn(c, 11L);
        Evidence e12 = evidenceIn(c, 12L);
        Evidence e13 = evidenceIn(c, 13L);
        StatementContradiction stays = row(s30, e11, "Seeded explanation");
        StatementContradiction goes = row(s30, e12, "Old");
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(c));
        when(statements.findAllById(Set.of(30L))).thenReturn(List.of(s30));
        when(evidence.findAllById(Set.of(11L, 13L))).thenReturn(List.of(e11, e13));
        when(contradictions.findByStatement_Suspect_CaseFile_Id(CASE_ID)).thenReturn(List.of(stays, goes));

        service.put(CASE_ID, request(pair(30, 11), pair(30, 13)), "alice");

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<StatementContradiction>> removed = ArgumentCaptor.forClass(List.class);
        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<StatementContradiction>> added = ArgumentCaptor.forClass(List.class);
        verify(contradictions).deleteAll(removed.capture());
        verify(contradictions).saveAll(added.capture());
        assertEquals(List.of(goes), removed.getValue());                       // only the pair that disappeared
        assertEquals(1, added.getValue().size());                              // only the new pair (30, 13)
        assertSame(e13, added.getValue().get(0).getEvidence());
        assertEquals("Seeded explanation", stays.getExplanation());            // the row that stays is untouched
    }

    @Test
    void put_emptyList_clearsEveryPair() {
        AppUser alice = known("alice", Role.USER);
        CaseFile c = caseWithId(CASE_ID, alice);
        Statement s30 = statementOf(suspectIn(c, 1L), 30L);
        StatementContradiction old = row(s30, evidenceIn(c, 11L), "Old");
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(c));
        when(contradictions.findByStatement_Suspect_CaseFile_Id(CASE_ID)).thenReturn(List.of(old));

        ContradictionsResponse response = service.put(CASE_ID, new ContradictionsRequest(List.of()), "alice");

        verify(contradictions).deleteAll(List.of(old));
        assertTrue(response.contradictions().isEmpty());
    }

    @Test
    void put_adminCanEditSomeoneElsesCase() {
        known("root", Role.ADMIN);
        CaseFile c = caseWithId(CASE_ID, author("alice"));
        Statement s30 = statementOf(suspectIn(c, 1L), 30L);
        Evidence e11 = evidenceIn(c, 11L);
        when(cases.findById(CASE_ID)).thenReturn(Optional.of(c));
        when(statements.findAllById(Set.of(30L))).thenReturn(List.of(s30));
        when(evidence.findAllById(Set.of(11L))).thenReturn(List.of(e11));
        when(contradictions.findByStatement_Suspect_CaseFile_Id(CASE_ID)).thenReturn(List.of());

        ContradictionsResponse response = service.put(CASE_ID, request(pair(30, 11)), "root");

        assertEquals(List.of(pair(30, 11)), response.contradictions());
    }

    // ---- contradictions stay optional ----

    @Test
    void aCaseWithNoPairAtAll_isStillPlayable() {
        CaseFile c = caseWithId(CASE_ID, author("alice"));
        suspectIn(c, 1L);
        suspectIn(c, 2L);
        evidenceIn(c, 11L);
        evidenceIn(c, 12L);

        // PlayableRule has no contradiction input: a saved solution + 2 suspects + 2 evidence is enough
        assertTrue(PlayableRule.isPlayable(c, true));
    }
}
