package com.case404.api.dto;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;

import com.case404.api.model.CaseFile;
import com.case404.api.model.CaseSolution;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * The author's own view of the solution of a case, plus a checklist of what still blocks play.
 * Only the author or an ADMIN can receive it (SolutionService checks that before building it),
 * so it must never be used by a public endpoint.
 * Build it inside a transaction: it reads the lazy suspects, evidence and culprit.
 */
public record SolutionResponse(
        @Schema(description = "Id of the culprit suspect, null while no solution is saved", nullable = true)
        Long culpritSuspectId,

        @Schema(description = "Ids of the key evidence, empty while no solution is saved")
        Set<Long> keyEvidenceIds,

        @Schema(description = "The author's explanation, null while no solution is saved", nullable = true)
        String explanation,

        @Schema(description = "True when nothing is missing: players can accuse")
        boolean playable,

        @Schema(description = "What is still missing before the case is playable (empty when playable)",
                example = "[\"At least 2 suspects (1 on file)\", \"Solution saved\"]")
        List<String> missing
) {

    /** Minimum content for a case to be playable. Group 2 moves this rule into PlayableRule. */
    static final int MIN_SUSPECTS = 2;
    static final int MIN_EVIDENCE = 2;

    /** @param solution the saved solution, or null when the author has not defined one yet */
    public static SolutionResponse from(CaseFile caseFile, CaseSolution solution) {
        List<String> missing = new ArrayList<>();
        int suspects = caseFile.getSuspects().size();
        int evidence = caseFile.getEvidence().size();
        if (suspects < MIN_SUSPECTS) {
            missing.add("At least " + MIN_SUSPECTS + " suspects (" + suspects + " on file)");
        }
        if (evidence < MIN_EVIDENCE) {
            missing.add("At least " + MIN_EVIDENCE + " evidence items (" + evidence + " on file)");
        }
        if (solution == null) {
            missing.add("Solution saved");
        }
        boolean playable = missing.isEmpty();

        if (solution == null) {
            return new SolutionResponse(null, Set.of(), null, playable, missing);
        }
        return new SolutionResponse(
                solution.getCulprit().getId(),
                new TreeSet<>(solution.getKeyEvidenceIds()),   // sorted copy: stable JSON, no shared mutable set
                solution.getExplanation(),
                playable,
                missing);
    }
}
