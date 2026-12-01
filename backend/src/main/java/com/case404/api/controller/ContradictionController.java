package com.case404.api.controller;

import com.case404.api.dto.ContradictionsRequest;
import com.case404.api.dto.ContradictionsResponse;
import com.case404.api.service.ContradictionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * The contradiction editor of a case. Both endpoints are for the author (or an ADMIN) only:
 * the pairs are hidden from everybody else. The user always comes from the JWT.
 */
@RestController
@RequestMapping("/api/cases/{caseId}/contradictions")
@Tag(name = "Contradictions", description = "The hidden contradictions of a case (statement + evidence), defined by its author")
public class ContradictionController {

    private final ContradictionService service;

    public ContradictionController(ContradictionService service) {
        this.service = service;
    }

    @GetMapping
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "Read the contradictions of my case",
            description = "Author or ADMIN only. Returns the saved (statementId, evidenceId) pairs, or an "
                    + "empty list while none is defined (not a 404). Never part of a public response.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "The saved pairs"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token"),
            @ApiResponse(responseCode = "403", description = "Not the author of this case (and not an ADMIN)"),
            @ApiResponse(responseCode = "404", description = "No case with this id")
    })
    public ContradictionsResponse get(@Parameter(description = "Case id", example = "1") @PathVariable Long caseId,
                                      @Parameter(hidden = true) Authentication authentication) {
        return service.get(caseId, authentication.getName());
    }

    @PutMapping
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "Replace the contradictions of my case",
            description = "Author or ADMIN only. Replaces the whole list of pairs; an empty list removes them all. "
                    + "Each statement and evidence item must belong to this case, and a pair may appear once. "
                    + "Contradictions are optional: a case without any is still playable. Flags players already "
                    + "made are not recomputed.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Pairs saved; the response is the new list"),
            @ApiResponse(responseCode = "400", description = "Validation error, a duplicate pair, or a statement / "
                    + "evidence item that does not belong to this case (same message whether it exists elsewhere or not)"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token"),
            @ApiResponse(responseCode = "403", description = "Not the author of this case (and not an ADMIN)"),
            @ApiResponse(responseCode = "404", description = "No case with this id")
    })
    public ContradictionsResponse put(@Parameter(description = "Case id", example = "1") @PathVariable Long caseId,
                                      @Valid @RequestBody ContradictionsRequest request,
                                      @Parameter(hidden = true) Authentication authentication) {
        return service.put(caseId, request, authentication.getName());
    }
}
