package com.case404.api.service;

import com.case404.api.exception.NotCaseOwnerException;
import com.case404.api.exception.ResourceNotFoundException;
import com.case404.api.model.AppUser;
import com.case404.api.model.CaseFile;
import com.case404.api.model.Role;
import com.case404.api.repository.UserRepository;
import org.springframework.stereotype.Component;

/**
 * The one ownership rule of the app: a case (and everything inside it: suspects, evidence)
 * may be changed by its author or by an ADMIN. A case with no author is ADMIN-only.
 * Used by CaseFileService, SuspectService and EvidenceService, so the rule lives in one place.
 * Call it only from inside a service method: it reads the lazy author of the case, so it needs
 * the transaction the service already opened (open-in-view is off).
 */
@Component
public class CaseOwnership {

    private final UserRepository userRepository;

    public CaseOwnership(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    /** Throws NotCaseOwnerException (403) unless the user is the author or an ADMIN. */
    public void assertCanModify(CaseFile caseFile, String username) {
        AppUser user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException("User " + username + " not found"));
        if (!canModify(caseFile, user)) {
            throw new NotCaseOwnerException();
        }
    }

    /**
     * The same rule as a yes/no, for a user the caller already loaded. Used to decide what a
     * viewer may SEE, where a "no" is not an error.
     */
    public boolean canModify(CaseFile caseFile, AppUser user) {
        boolean isAdmin = user.getRole() == Role.ADMIN;
        boolean isAuthor = caseFile.getAuthor() != null
                && caseFile.getAuthor().getUsername().equals(user.getUsername());
        return isAdmin || isAuthor;
    }
}
