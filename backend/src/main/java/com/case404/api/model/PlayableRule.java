package com.case404.api.model;

import java.util.ArrayList;
import java.util.List;

/**
 * The one rule that decides if a case can be played: it needs a saved solution, at least
 * MIN_SUSPECTS suspects and at least MIN_EVIDENCE evidence items.
 * Used by the public "playable" flag, the accuse endpoint and the author's checklist,
 * so the three can never disagree.
 * "Solution saved" is enough for "complete": the solution can only be saved with a culprit,
 * at least one key evidence item and an explanation (see SolutionRequest and SolutionService).
 * Reads the lazy suspect and evidence lists, so call it inside a transaction.
 */
public final class PlayableRule {

    public static final int MIN_SUSPECTS = 2;
    public static final int MIN_EVIDENCE = 2;

    private PlayableRule() {
        // only static methods
    }

    /** What is still missing, in a readable form. Empty when the case is playable. */
    public static List<String> missing(CaseFile caseFile, boolean hasSolution) {
        List<String> missing = new ArrayList<>();
        int suspects = caseFile.getSuspects().size();
        int evidence = caseFile.getEvidence().size();
        if (suspects < MIN_SUSPECTS) {
            missing.add("At least " + MIN_SUSPECTS + " suspects (" + suspects + " on file)");
        }
        if (evidence < MIN_EVIDENCE) {
            missing.add("At least " + MIN_EVIDENCE + " evidence items (" + evidence + " on file)");
        }
        if (!hasSolution) {
            missing.add("Solution saved");
        }
        return missing;
    }

    public static boolean isPlayable(CaseFile caseFile, boolean hasSolution) {
        return missing(caseFile, hasSolution).isEmpty();
    }
}
