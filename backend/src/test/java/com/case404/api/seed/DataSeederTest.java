package com.case404.api.seed;

import com.case404.api.model.AppUser;
import com.case404.api.model.CaseFile;
import com.case404.api.model.CaseSolution;
import com.case404.api.model.CaseStatus;
import com.case404.api.model.Difficulty;
import com.case404.api.model.Evidence;
import com.case404.api.model.EvidenceType;
import com.case404.api.model.Suspect;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.CaseSolutionRepository;
import com.case404.api.repository.StatementContradictionRepository;
import com.case404.api.repository.SuspectReactionRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDate;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Unit test of the seeder: the repositories are mocks, so no database is needed. */
@ExtendWith(MockitoExtension.class)
class DataSeederTest {

    @Mock CaseFileRepository cases;
    @Mock CaseSolutionRepository solutions;
    @Mock SuspectReactionRepository reactions;
    @Mock StatementContradictionRepository contradictions;

    @InjectMocks DataSeeder seeder;

    @Test
    void emptyDatabase_createsCase001WithAllContent() {
        // Without a database nothing gets an id, so give evidence ids the way the database would.
        when(cases.saveAndFlush(any())).thenAnswer(inv -> {
            CaseFile saved = inv.getArgument(0);
            long id = 100;
            for (Evidence e : saved.getEvidence()) {
                ReflectionTestUtils.setField(e, "id", id++);
            }
            return saved;
        });

        seeder.run();

        CaseFile c = savedCase();
        assertEquals("001", c.getCode());
        assertEquals(4, c.getSuspects().size());
        assertEquals(5, c.getEvidence().size());
        c.getEvidence().forEach(e -> {
            assertNotNull(e.getType(), e.getCode() + " has no type");
            assertNotNull(e.getContent(), e.getCode() + " has no content");
        });
        c.getSuspects().forEach(s -> {
            assertTrue(s.getStatements().size() >= 1);
            assertTrue(s.getStatement().startsWith(s.getStatements().get(0).getText()),
                    "suspects.statement must stay filled");
        });

        // hidden tables: 1 solution, 4 suspects x 5 evidence reactions, 2 contradictions
        ArgumentCaptor<CaseSolution> solution = ArgumentCaptor.forClass(CaseSolution.class);
        verify(solutions).save(solution.capture());
        assertEquals("Elena Vale", solution.getValue().getCulprit().getName());
        // E01..E05 got ids 100..104, so E02 = 101 and E04 = 103
        assertEquals(java.util.Set.of(101L, 103L), solution.getValue().getKeyEvidenceIds());
        verify(reactions, times(20)).save(any());
        verify(contradictions, times(2)).save(any());
    }

    @Test
    void oldSeededCase_isUpgradedInPlace() {
        CaseFile old = oldSeededCase(null);
        when(cases.findByCode("001")).thenReturn(Optional.of(old));
        Evidence oldE01 = old.getEvidence().get(0);

        seeder.run();

        // the same objects (so the same database rows and ids) were updated, nothing was recreated
        assertEquals(oldE01, old.getEvidence().get(0));
        assertEquals("Last Camera Frame", oldE01.getName());
        assertEquals(EvidenceType.PHOTO, oldE01.getType());
        assertEquals(5, old.getEvidence().size());
        assertEquals(4, old.getSuspects().size());
        Suspect elena = old.getSuspects().get(0);
        assertEquals("I left the studio at ten.", elena.getStatements().get(0).getText());
        verify(solutions).save(any());
    }

    @Test
    void alreadyUpgradedCase_isLeftAlone() {
        CaseFile done = oldSeededCase(null);
        when(cases.findByCode("001")).thenReturn(Optional.of(done));
        when(solutions.findByCaseFileId(any())).thenReturn(Optional.of(new CaseSolution()));

        seeder.run();

        verify(solutions, never()).save(any());
        verify(cases, never()).saveAndFlush(any());
        assertEquals("Vintage Camera", done.getEvidence().get(0).getName());
    }

    @Test
    void case001WrittenByAUser_isNeverTouched() {
        CaseFile mine = oldSeededCase(new AppUser());
        when(cases.findByCode("001")).thenReturn(Optional.of(mine));

        seeder.run();

        verify(cases, never()).saveAndFlush(any());
        verify(solutions, never()).save(any());
        assertNull(mine.getEvidence().get(0).getType());
    }

    @Test
    void otherCasesExistButNot001_nothingIsInserted() {
        when(cases.count()).thenReturn(3L);

        seeder.run();

        verify(cases, never()).saveAndFlush(any());
    }

    // ------------------------------------------------------------ helpers

    private CaseFile savedCase() {
        ArgumentCaptor<CaseFile> captor = ArgumentCaptor.forClass(CaseFile.class);
        verify(cases).saveAndFlush(captor.capture());
        return captor.getValue();
    }

    /** What the database looked like before this feature: old evidence, one statement text, no types. */
    private CaseFile oldSeededCase(AppUser author) {
        CaseFile c = new CaseFile();
        c.setCode("001");
        c.setTitle("The Last Photograph");
        c.setCategory("Homicide");
        c.setDifficulty(Difficulty.MEDIUM);
        c.setStatus(CaseStatus.IN_PROGRESS);
        c.setLocation("Studio A, Paris, France");
        c.setIncidentDate(LocalDate.of(2026, 10, 30));
        c.setVictimName("Arthur Moreau");
        c.setAuthor(author);
        for (String name : new String[]{"Elena Vale", "Victor Hale", "Daniel Reed", "Margaret Whitmore"}) {
            Suspect s = new Suspect();
            s.setCaseFile(c);
            s.setName(name);
            s.setRole("old role");
            s.setStatement("Says something old.");
            c.getSuspects().add(s);
        }
        for (String code : new String[]{"E01", "E02", "E03", "E04", "E05"}) {
            Evidence e = new Evidence();
            e.setCaseFile(c);
            e.setCode(code);
            e.setName("Vintage Camera");
            c.getEvidence().add(e);
        }
        return c;
    }
}
