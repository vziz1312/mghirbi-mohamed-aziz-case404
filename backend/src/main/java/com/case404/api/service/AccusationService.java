package com.case404.api.service;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.case404.api.dto.AccusationRequest;
import com.case404.api.dto.AccusationResponse;
import com.case404.api.dto.MySolutionResponse;
import com.case404.api.dto.MyStatusResponse;
import com.case404.api.exception.AccusationRefusedException;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.model.AppUser;
import com.case404.api.model.Attempt;
import com.case404.api.model.CaseFile;
import com.case404.api.model.CaseSolution;
import com.case404.api.model.Evidence;
import com.case404.api.model.PlayableRule;
import com.case404.api.model.Suspect;
import com.case404.api.repository.AttemptRepository;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.CaseSolutionRepository;
import com.case404.api.repository.EvidenceRepository;
import com.case404.api.repository.SuspectRepository;
import com.case404.api.repository.UserRepository;

/**
 * Checks accusations. The hidden solution is read here and only here; the only part of it
 * that ever leaves is the explanation and key evidence of a CORRECT answer.
 * The username always comes from the JWT, never from the request body.
 */
@Service
@Transactional
public class AccusationService {

    static final int MAX_ATTEMPTS = 3;

    private final CaseFileRepository caseRepository;
    private final UserRepository userRepository;
    private final SuspectRepository suspectRepository;
    private final EvidenceRepository evidenceRepository;
    private final CaseSolutionRepository solutionRepository;
    private final AttemptRepository attemptRepository;

    public AccusationService(CaseFileRepository caseRepository, UserRepository userRepository,
                             SuspectRepository suspectRepository, EvidenceRepository evidenceRepository,
                             CaseSolutionRepository solutionRepository, AttemptRepository attemptRepository) {
        this.caseRepository = caseRepository;
        this.userRepository = userRepository;
        this.suspectRepository = suspectRepository;
        this.evidenceRepository = evidenceRepository;
        this.solutionRepository = solutionRepository;
        this.attemptRepository = attemptRepository;
    }

    public AccusationResponse accuse(Long caseId, String username, AccusationRequest request) {
        AppUser user = getUserOrThrow(username);
        CaseFile caseFile = caseRepository.findById(caseId)
                .orElseThrow(() -> new ResourceNotFoundException("Case", caseId));

        // 1. The author cannot solve their own case (a case with no author is playable)
        if (caseFile.getAuthor() != null && caseFile.getAuthor().getUsername().equals(username)) {
            throw new AccusationRefusedException(HttpStatus.FORBIDDEN, "You cannot solve your own case");
        }

        // 1b. The case must be playable (a solution, at least 2 suspects, at least 2 evidence items).
        //     Checked before anything is counted or saved, so a refused request costs no attempt.
        //     existsBy... does not load the hidden solution; the message only lists what is missing.
        List<String> missing = PlayableRule.missing(caseFile, solutionRepository.existsByCaseFileId(caseId));
        if (!missing.isEmpty()) {
            throw new AccusationRefusedException(HttpStatus.CONFLICT,
                    "This case cannot be played yet: " + String.join("; ", missing));
        }

        // 2. Points are earned only once
        if (attemptRepository.existsByUserIdAndCaseFileIdAndCorrectTrue(user.getId(), caseId)) {
            throw new AccusationRefusedException(HttpStatus.CONFLICT, "You have already solved this case");
        }

        // 3. Attempts are counted in the database, so refreshing or logging out resets nothing
        long used = attemptRepository.countByUserIdAndCaseFileId(user.getId(), caseId);
        if (used >= MAX_ATTEMPTS) {
            throw new AccusationRefusedException(HttpStatus.CONFLICT,
                    "No attempts left: this case is locked for you");
        }

        CaseSolution solution = solutionRepository.findByCaseFileId(caseId)
                .orElseThrow(() -> new AccusationRefusedException(HttpStatus.CONFLICT,
                        "This case cannot be played yet"));

        // 4. The ids must belong to this case. Checked before saving, so a bad request costs no attempt.
        Suspect accused = suspectRepository.findById(request.suspectId())
                .filter(s -> s.getCaseFile().getId().equals(caseId))
                .orElseThrow(() -> new AccusationRefusedException(HttpStatus.BAD_REQUEST,
                        "The suspect does not belong to this case"));
        assertEvidenceBelongsToCase(request.evidenceIds(), caseId);

        // 5. Correct only if the suspect is the culprit AND the evidence set is EXACTLY the key set.
        //    Set.equals: a subset and a superset are both wrong.
        boolean correct = accused.getId().equals(solution.getCulprit().getId())
                && request.evidenceIds().equals(solution.getKeyEvidenceIds());

        int attemptNumber = (int) used + 1;
        int attemptsLeft = MAX_ATTEMPTS - attemptNumber;

        Attempt attempt = new Attempt();
        attempt.setUser(user);
        attempt.setCaseFile(caseFile);
        attempt.setAccused(accused);
        attempt.getCitedEvidenceIds().addAll(request.evidenceIds());
        attempt.setCorrect(correct);

        if (!correct) {
            attemptRepository.save(attempt);
            return AccusationResponse.wrong(attemptsLeft);   // nothing says which part was wrong
        }

        int points = pointsFor(caseFile, attemptNumber);
        attempt.setPointsEarned(points);
        attemptRepository.save(attempt);
        return AccusationResponse.right(attemptsLeft, points, attemptNumber,
                solution.getExplanation(), Set.copyOf(solution.getKeyEvidenceIds()));
    }

    @Transactional(readOnly = true)
    public MyStatusResponse myStatus(Long caseId, String username) {
        AppUser user = getUserOrThrow(username);
        if (!caseRepository.existsById(caseId)) {
            throw new ResourceNotFoundException("Case", caseId);
        }
        int used = (int) attemptRepository.countByUserIdAndCaseFileId(user.getId(), caseId);
        Optional<Attempt> solvedAttempt =
                attemptRepository.findFirstByUserIdAndCaseFileIdAndCorrectTrue(user.getId(), caseId);
        boolean solved = solvedAttempt.isPresent();
        // The points come from the correct attempt: null for anyone who has not solved the case
        Integer points = solvedAttempt.map(Attempt::getPointsEarned).orElse(null);
        return new MyStatusResponse(used, Math.max(0, MAX_ATTEMPTS - used), solved,
                !solved && used >= MAX_ATTEMPTS, points);
    }

    /**
     * The verdict of a solved case, so the player still sees it after a refresh.
     * The explanation is read only after we found the user's CORRECT attempt: anyone else
     * (never played, only wrong attempts, locked, author) gets the same 403 and learns nothing.
     */
    @Transactional(readOnly = true)
    public MySolutionResponse mySolution(Long caseId, String username) {
        AppUser user = getUserOrThrow(username);
        if (!caseRepository.existsById(caseId)) {
            throw new ResourceNotFoundException("Case", caseId);
        }
        Attempt solvedAttempt = attemptRepository
                .findFirstByUserIdAndCaseFileIdAndCorrectTrue(user.getId(), caseId)
                .orElseThrow(() -> new AccusationRefusedException(HttpStatus.FORBIDDEN,
                        "Solve this case to unlock its explanation"));

        CaseSolution solution = solutionRepository.findByCaseFileId(caseId)
                .orElseThrow(() -> new AccusationRefusedException(HttpStatus.CONFLICT,
                        "This case cannot be played yet"));

        int used = (int) attemptRepository.countByUserIdAndCaseFileId(user.getId(), caseId);
        return new MySolutionResponse(solvedAttempt.getPointsEarned(), used,
                solution.getExplanation(), Set.copyOf(solution.getKeyEvidenceIds()));
    }

    /** Base points of the difficulty times 1 / 0.75 / 0.5 for attempt 1 / 2 / 3, rounded. */
    static int pointsFor(CaseFile caseFile, int attemptNumber) {
        double multiplier = switch (attemptNumber) {
            case 1 -> 1.0;
            case 2 -> 0.75;
            default -> 0.5;
        };
        return (int) Math.round(caseFile.getDifficulty().basePoints() * multiplier);
    }

    private void assertEvidenceBelongsToCase(Set<Long> evidenceIds, Long caseId) {
        List<Evidence> found = evidenceRepository.findAllById(evidenceIds);
        boolean allExist = found.size() == evidenceIds.size();
        boolean allInCase = found.stream().allMatch(e -> e.getCaseFile().getId().equals(caseId));
        if (!allExist || !allInCase) {
            throw new AccusationRefusedException(HttpStatus.BAD_REQUEST,
                    "Some evidence does not belong to this case");
        }
    }

    private AppUser getUserOrThrow(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException("User " + username + " not found"));
    }
}
