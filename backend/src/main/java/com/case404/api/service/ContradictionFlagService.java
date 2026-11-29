package com.case404.api.service;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.case404.api.dto.FlagRequest;
import com.case404.api.dto.FlagResponse;
import com.case404.api.dto.MyFlagsResponse;
import com.case404.api.exception.AccusationRefusedException;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.model.AppUser;
import com.case404.api.model.CaseFile;
import com.case404.api.model.ContradictionFlag;
import com.case404.api.model.Evidence;
import com.case404.api.model.Statement;
import com.case404.api.repository.AttemptRepository;
import com.case404.api.repository.CaseFileRepository;
import com.case404.api.repository.ContradictionFlagRepository;
import com.case404.api.repository.EvidenceRepository;
import com.case404.api.repository.StatementContradictionRepository;
import com.case404.api.repository.StatementRepository;
import com.case404.api.repository.UserRepository;

/**
 * Checks the contradictions a player flags. The hidden statement_contradictions table is read
 * here and only to ask "does this pair exist?": its explanation is never read, so it cannot leave.
 * Flags give no points. The username always comes from the JWT, never from the request body.
 */
@Service
@Transactional
public class ContradictionFlagService {

    /** Wrong flags a player may make per case. Same number is mirrored in the frontend model. */
    static final int MAX_WRONG_FLAGS = 5;

    private final CaseFileRepository caseRepository;
    private final UserRepository userRepository;
    private final StatementRepository statementRepository;
    private final EvidenceRepository evidenceRepository;
    private final StatementContradictionRepository contradictionRepository;
    private final ContradictionFlagRepository flagRepository;
    private final AttemptRepository attemptRepository;

    public ContradictionFlagService(CaseFileRepository caseRepository, UserRepository userRepository,
                                    StatementRepository statementRepository, EvidenceRepository evidenceRepository,
                                    StatementContradictionRepository contradictionRepository,
                                    ContradictionFlagRepository flagRepository, AttemptRepository attemptRepository) {
        this.caseRepository = caseRepository;
        this.userRepository = userRepository;
        this.statementRepository = statementRepository;
        this.evidenceRepository = evidenceRepository;
        this.contradictionRepository = contradictionRepository;
        this.flagRepository = flagRepository;
        this.attemptRepository = attemptRepository;
    }

    public FlagResponse flag(Long caseId, String username, FlagRequest request) {
        AppUser user = getUserOrThrow(username);

        // 1. The case must exist (404)
        CaseFile caseFile = caseRepository.findById(caseId)
                .orElseThrow(() -> new ResourceNotFoundException("Case", caseId));

        // 2. The author cannot flag in their own case (a case with no author is playable)
        if (caseFile.getAuthor() != null && caseFile.getAuthor().getUsername().equals(username)) {
            throw new AccusationRefusedException(HttpStatus.FORBIDDEN, "You cannot flag in your own case");
        }

        // 3. Once the case is solved, flagging is over
        if (attemptRepository.existsByUserIdAndCaseFileIdAndCorrectTrue(user.getId(), caseId)) {
            throw new AccusationRefusedException(HttpStatus.CONFLICT, "You have already solved this case");
        }

        // 4. The limit is counted in the database, so refreshing or logging out resets nothing
        long wrongUsed = flagRepository.countByUserIdAndCaseFileIdAndCorrectFalse(user.getId(), caseId);
        if (wrongUsed >= MAX_WRONG_FLAGS) {
            throw new AccusationRefusedException(HttpStatus.CONFLICT, "No flags left on this case");
        }

        // 5. Both references must belong to this case. Checked before saving, so a bad request costs nothing.
        Statement statement = statementRepository.findById(request.statementId())
                .filter(s -> s.getSuspect().getCaseFile().getId().equals(caseId))
                .orElseThrow(() -> new AccusationRefusedException(HttpStatus.BAD_REQUEST,
                        "The statement does not belong to this case"));
        Evidence evidence = evidenceRepository.findById(request.evidenceId())
                .filter(e -> e.getCaseFile().getId().equals(caseId))
                .orElseThrow(() -> new AccusationRefusedException(HttpStatus.BAD_REQUEST,
                        "The evidence does not belong to this case"));

        int wrongLeft = (int) (MAX_WRONG_FLAGS - wrongUsed);

        // 6. Repeat rule: a pair already flagged is answered again but never stored or charged twice
        var previous = flagRepository.findByUserIdAndCaseFileIdAndStatementIdAndEvidenceId(
                user.getId(), caseId, statement.getId(), evidence.getId());
        if (previous.isPresent()) {
            return new FlagResponse(previous.get().isCorrect(), wrongLeft);
        }

        // 7. Compare with the hidden table. Only a yes/no comes out of it.
        boolean correct = contradictionRepository.existsByStatementIdAndEvidenceId(statement.getId(), evidence.getId());

        ContradictionFlag flag = new ContradictionFlag();
        flag.setUser(user);
        flag.setCaseFile(caseFile);
        flag.setStatement(statement);
        flag.setEvidence(evidence);
        flag.setCorrect(correct);
        flagRepository.save(flag);

        return new FlagResponse(correct, correct ? wrongLeft : wrongLeft - 1);
    }

    /** The correct flags of the logged-in player and the wrong flags left. Never the wrong ones. */
    @Transactional(readOnly = true)
    public MyFlagsResponse myFlags(Long caseId, String username) {
        AppUser user = getUserOrThrow(username);
        if (!caseRepository.existsById(caseId)) {
            throw new ResourceNotFoundException("Case", caseId);
        }
        List<MyFlagsResponse.FoundPair> found = flagRepository
                .findByUserIdAndCaseFileIdAndCorrectTrueOrderByCreatedAt(user.getId(), caseId).stream()
                .map(MyFlagsResponse.FoundPair::from)
                .toList();
        long wrongUsed = flagRepository.countByUserIdAndCaseFileIdAndCorrectFalse(user.getId(), caseId);
        return new MyFlagsResponse(found, (int) Math.max(0, MAX_WRONG_FLAGS - wrongUsed));
    }

    private AppUser getUserOrThrow(String username) {
        return userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException("User " + username + " not found"));
    }
}
