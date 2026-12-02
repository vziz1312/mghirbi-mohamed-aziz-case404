package com.case404.api.service;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.case404.api.dto.HintsRequest;
import com.case404.api.dto.HintsResponse;
import com.case404.api.dto.MyHintsResponse;
import com.case404.api.dto.RevealHintRequest;
import com.case404.api.dto.RevealHintResponse;
import com.case404.api.exception.AccusationRefusedException;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.model.AppUser;
import com.case404.api.model.CaseFile;
import com.case404.api.model.HintProgress;
import com.case404.api.model.PlayableRule;
import com.case404.api.repository.AttemptRepository;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.CaseSolutionRepository;
import com.case404.api.repository.HintProgressRepository;
import com.case404.api.repository.UserRepository;

/**
 * Hints of a case. The author (or an ADMIN) reads and writes the whole list; a player only ever
 * gets the hints they revealed, one at a time. The username always comes from the JWT.
 */
@Service
@Transactional
public class HintService {

    private final CaseFileRepository cases;
    private final UserRepository users;
    private final CaseSolutionRepository solutions;
    private final AttemptRepository attempts;
    private final HintProgressRepository progresses;
    private final CaseOwnership ownership;

    public HintService(CaseFileRepository cases, UserRepository users, CaseSolutionRepository solutions,
                       AttemptRepository attempts, HintProgressRepository progresses,
                       CaseOwnership ownership) {
        this.cases = cases;
        this.users = users;
        this.solutions = solutions;
        this.attempts = attempts;
        this.progresses = progresses;
        this.ownership = ownership;
    }

    /** All the hints, for the author or an ADMIN. */
    @Transactional(readOnly = true)
    public HintsResponse getAll(Long caseId, String username) {
        CaseFile caseFile = findCase(caseId);                         // 404 first
        ownership.assertCanModify(caseFile, username);                // then 403
        // copyOf reads the lazy list now, while the transaction is still open
        return new HintsResponse(List.copyOf(caseFile.getHints()));
    }

    /**
     * Replaces the whole list. Players keep their revealed COUNT, so after an edit they see the
     * new texts at the same positions.
     */
    public HintsResponse replace(Long caseId, HintsRequest request, String username) {
        CaseFile caseFile = findCase(caseId);                         // 404 first
        ownership.assertCanModify(caseFile, username);                // then 403
        caseFile.replaceHints(request.hints().stream().map(String::strip).toList());
        return new HintsResponse(List.copyOf(caseFile.getHints()));   // Hibernate saves on commit
    }

    /**
     * Gives the player hint number {@code index}, and nothing else.
     * Already revealed: same answer, nothing changes. The next one: the count goes up by one.
     * Skipping ahead or asking past the last hint: 409.
     */
    public RevealHintResponse reveal(Long caseId, RevealHintRequest request, String username) {
        AppUser user = getUser(username);
        CaseFile caseFile = findCase(caseId);

        // Same refusals as flags: not your own case, not an unfinished one, not after solving
        if (caseFile.getAuthor() != null && caseFile.getAuthor().getUsername().equals(username)) {
            throw new AccusationRefusedException(HttpStatus.FORBIDDEN,
                    "You cannot reveal hints on your own case");
        }
        if (!PlayableRule.isPlayable(caseFile, solutions.existsByCaseFileId(caseId))) {
            throw new AccusationRefusedException(HttpStatus.CONFLICT, "This case cannot be played yet");
        }
        if (attempts.existsByUserIdAndCaseFileIdAndCorrectTrue(user.getId(), caseId)) {
            throw new AccusationRefusedException(HttpStatus.CONFLICT, "You have already solved this case");
        }

        List<String> hints = caseFile.getHints();
        int index = request.index();
        if (index > hints.size()) {                                   // the cap
            throw new AccusationRefusedException(HttpStatus.CONFLICT, "No more hints on this case");
        }
        HintProgress progress = progresses.findByUserIdAndCaseFileId(user.getId(), caseId).orElse(null);
        int revealed = progress == null ? 0 : progress.getRevealedCount();
        if (index > revealed + 1) {
            throw new AccusationRefusedException(HttpStatus.CONFLICT, "Reveal the hints in order");
        }

        if (index > revealed) {
            if (progress == null) {
                progress = new HintProgress();
                progress.setUser(user);
                progress.setCaseFile(caseFile);
            }
            // We store the index itself, not "count + 1", so the same call twice cannot count twice.
            // Known limit: two FIRST reveals at the exact same moment both try to insert the row; the
            // unique (user, case) key rejects one with an error, and calling again works.
            progress.setRevealedCount(index);
            progresses.save(progress);
        }
        return new RevealHintResponse(index, hints.get(index - 1), hints.size());
    }

    /** What this player already revealed, so it is still there after a page refresh. */
    @Transactional(readOnly = true)
    public MyHintsResponse myHints(Long caseId, String username) {
        AppUser user = getUser(username);
        CaseFile caseFile = findCase(caseId);
        List<String> hints = caseFile.getHints();
        int revealed = progresses.findByUserIdAndCaseFileId(user.getId(), caseId)
                .map(HintProgress::getRevealedCount)
                .orElse(0);
        // min: the author may have removed hints since the player revealed them
        List<String> mine = List.copyOf(hints.subList(0, Math.min(revealed, hints.size())));
        return new MyHintsResponse(mine, hints.size());
    }

    private CaseFile findCase(Long caseId) {
        return cases.findById(caseId)
                .orElseThrow(() -> new ResourceNotFoundException("Case", caseId));
    }

    private AppUser getUser(String username) {
        return users.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException("User " + username + " not found"));
    }
}
