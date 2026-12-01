package com.case404.api.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;

import org.junit.jupiter.api.Test;

/** A case is playable only with a saved solution, at least 2 suspects and at least 2 evidence items. */
class PlayableRuleTest {

    private CaseFile caseWith(int suspects, int evidence) {
        CaseFile c = new CaseFile();
        for (int i = 0; i < suspects; i++) {
            c.getSuspects().add(new Suspect());
        }
        for (int i = 0; i < evidence; i++) {
            c.getEvidence().add(new Evidence());
        }
        return c;
    }

    @Test
    void enoughContentAndASolution_isPlayable() {
        CaseFile c = caseWith(2, 2);

        assertTrue(PlayableRule.isPlayable(c, true));
        assertTrue(PlayableRule.missing(c, true).isEmpty());
    }

    @Test
    void moreThanTheMinimum_isPlayable() {
        assertTrue(PlayableRule.isPlayable(caseWith(5, 7), true));
    }

    @Test
    void noSolution_isNotPlayable_evenWithPlentyOfContent() {
        CaseFile c = caseWith(4, 5);

        assertFalse(PlayableRule.isPlayable(c, false));
        assertEquals(List.of("Solution saved"), PlayableRule.missing(c, false));
    }

    @Test
    void oneSuspect_isNotPlayable() {
        CaseFile c = caseWith(1, 2);

        assertFalse(PlayableRule.isPlayable(c, true));
        assertEquals(List.of("At least 2 suspects (1 on file)"), PlayableRule.missing(c, true));
    }

    @Test
    void oneEvidenceItem_isNotPlayable() {
        CaseFile c = caseWith(2, 1);

        assertFalse(PlayableRule.isPlayable(c, true));
        assertEquals(List.of("At least 2 evidence items (1 on file)"), PlayableRule.missing(c, true));
    }

    @Test
    void emptyCaseWithNoSolution_listsEverythingThatIsMissing_inOrder() {
        assertEquals(
                List.of("At least 2 suspects (0 on file)", "At least 2 evidence items (0 on file)", "Solution saved"),
                PlayableRule.missing(caseWith(0, 0), false));
    }

    @Test
    void theMinimumsAreTwoAndTwo() {
        // The README and the UI checklist say "2 suspects and 2 evidence items": change them together
        assertEquals(2, PlayableRule.MIN_SUSPECTS);
        assertEquals(2, PlayableRule.MIN_EVIDENCE);
    }
}
