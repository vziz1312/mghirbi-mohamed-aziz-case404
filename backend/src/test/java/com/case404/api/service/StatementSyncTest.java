package com.case404.api.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import com.case404.api.model.Statement;
import com.case404.api.model.Suspect;

/**
 * One sentence per line, rows matched by position, ids kept for the rows that stay.
 * Pure unit test: Suspect and Statement are plain objects, so no mock is needed.
 * Ids are set by reflection, as the database would.
 */
class StatementSyncTest {

    /** A suspect that already has these sentences as rows with ids 100, 101, 102... and the text joined by newlines. */
    private Suspect suspectWith(String... sentences) {
        Suspect s = new Suspect();
        for (int i = 0; i < sentences.length; i++) {
            Statement row = new Statement();
            ReflectionTestUtils.setField(row, "id", 100L + i);
            row.setSuspect(s);
            row.setPosition(i);
            row.setText(sentences[i]);
            s.getStatements().add(row);
        }
        s.setStatement(String.join("\n", sentences));
        return s;
    }

    private List<String> texts(Suspect s) {
        return s.getStatements().stream().map(Statement::getText).toList();
    }

    private List<Long> ids(Suspect s) {
        return s.getStatements().stream().map(Statement::getId).toList();
    }

    private List<Integer> positions(Suspect s) {
        return s.getStatements().stream().map(Statement::getPosition).toList();
    }

    // ---- create / build ----

    @Test
    void newSuspect_getsOneRowPerLine_withPositions_andTheNormalisedText() {
        Suspect s = new Suspect();

        StatementSync.apply(s, "I left at ten.\nI went home.\nI slept.");

        assertEquals(List.of("I left at ten.", "I went home.", "I slept."), texts(s));
        assertEquals(List.of(0, 1, 2), positions(s));
        assertEquals("I left at ten.\nI went home.\nI slept.", s.getStatement());
        s.getStatements().forEach(row -> assertTrue(row.getSuspect() == s));
    }

    @Test
    void textWithNoRowsYet_aSuspectMadeBeforeThisFeature_getsItsRowsBuilt() {
        Suspect old = new Suspect();
        old.setStatement("I left at ten.\nI went home.");   // text only, no rows

        StatementSync.apply(old, "I left at ten.\nI went home.");   // saved unchanged

        assertEquals(List.of("I left at ten.", "I went home."), texts(old));
    }

    // ---- unchanged text ----

    @Test
    void sameText_withRows_touchesNothing_evenIfTheTextIsOneLineButTheRowsAreMany() {
        // The case 001 shape: one line of text, one row per sentence
        Suspect elena = suspectWith("I left at ten.", "I went home.", "I slept.");
        elena.setStatement("I left at ten. I went home. I slept.");

        StatementSync.apply(elena, "I left at ten. I went home. I slept.");

        assertEquals(List.of(100L, 101L, 102L), ids(elena));
        assertEquals(List.of("I left at ten.", "I went home.", "I slept."), texts(elena));
        assertEquals("I left at ten. I went home. I slept.", elena.getStatement());
    }

    @Test
    void theRowsJoinedByNewlines_leaveEveryRowAndIdUntouched() {
        // What the new form sends: the existing rows joined by newlines
        Suspect s = suspectWith("A.", "B.", "C.");
        s.setStatement("A. B. C.");   // old single-line text

        StatementSync.apply(s, "A.\nB.\nC.");

        assertEquals(List.of(100L, 101L, 102L), ids(s));
        assertEquals(List.of("A.", "B.", "C."), texts(s));
        assertEquals("A.\nB.\nC.", s.getStatement());   // the text is now normalised, the rows are the same
    }

    // ---- editing keeps ids by position ----

    @Test
    void changingOneLine_changesOnlyThatRow_andKeepsAllIds() {
        Suspect s = suspectWith("A.", "B.", "C.");

        StatementSync.apply(s, "A.\nB changed.\nC.");

        assertEquals(List.of("A.", "B changed.", "C."), texts(s));
        assertEquals(List.of(100L, 101L, 102L), ids(s));
    }

    @Test
    void appendingALine_addsOneRowWithANewId_andKeepsTheOldOnes() {
        Suspect s = suspectWith("A.", "B.");

        StatementSync.apply(s, "A.\nB.\nC.");

        assertEquals(List.of("A.", "B.", "C."), texts(s));
        assertEquals(List.of(100L, 101L), ids(s).subList(0, 2));
        assertEquals(null, ids(s).get(2));   // the new row has no id until it is saved
        assertEquals(List.of(0, 1, 2), positions(s));
    }

    @Test
    void removingTheLastLine_dropsOnlyTheLastRow() {
        Suspect s = suspectWith("A.", "B.", "C.");

        StatementSync.apply(s, "A.\nB.");

        assertEquals(List.of("A.", "B."), texts(s));
        assertEquals(List.of(100L, 101L), ids(s));
    }

    @Test
    void removingSeveralLinesFromTheEnd_keepsTheFirstRowsIds() {
        Suspect s = suspectWith("A.", "B.", "C.", "D.");

        StatementSync.apply(s, "A.");

        assertEquals(List.of("A."), texts(s));
        assertEquals(List.of(100L), ids(s));
    }

    @Test
    void insertingALineInTheMiddle_shiftsTheTextsBelow_butKeepsTheIdsByPosition() {
        // The known limit of matching by position: row 1 now says "NEW.", row 2 says "B.", a new row says "C."
        Suspect s = suspectWith("A.", "B.", "C.");

        StatementSync.apply(s, "A.\nNEW.\nB.\nC.");

        assertEquals(List.of("A.", "NEW.", "B.", "C."), texts(s));
        assertEquals(List.of(100L, 101L, 102L), ids(s).subList(0, 3));
        assertNotEquals("B.", s.getStatements().get(1).getText());   // id 101 used to say "B."
    }

    // ---- cleaning the text ----

    @Test
    void blankLinesAndSurroundingSpaces_areDropped() {
        Suspect s = new Suspect();

        StatementSync.apply(s, "  A.  \n\n   \nB.\n");

        assertEquals(List.of("A.", "B."), texts(s));
        assertEquals("A.\nB.", s.getStatement());
    }

    @Test
    void windowsLineEndings_areHandled() {
        Suspect s = new Suspect();

        StatementSync.apply(s, "A.\r\nB.\r\nC.");

        assertEquals(List.of("A.", "B.", "C."), texts(s));
    }

    // ---- null and blank ----

    @Test
    void nullText_onASuspectWithRows_leavesRowsIdsAndTextUntouched() {
        Suspect s = suspectWith("A.", "B.");

        StatementSync.apply(s, null);

        assertEquals(List.of("A.", "B."), texts(s));
        assertEquals(List.of(100L, 101L), ids(s));
        assertEquals("A.\nB.", s.getStatement());
    }

    @Test
    void emptyString_clearsTheRows_andTheText() {
        Suspect s = suspectWith("A.", "B.");

        StatementSync.apply(s, "");

        assertTrue(s.getStatements().isEmpty());
        assertNull(s.getStatement());
    }

    @Test
    void onlySpacesAndNewlines_clearTheRowsToo() {
        Suspect s = suspectWith("A.", "B.");

        StatementSync.apply(s, "  \n ");

        assertTrue(s.getStatements().isEmpty());
        assertNull(s.getStatement());
    }

    @Test
    void nullText_onANewSuspect_givesNoRowsAndNoText() {
        Suspect s = new Suspect();

        StatementSync.apply(s, null);

        assertTrue(s.getStatements().isEmpty());
        assertNull(s.getStatement());
    }
}
