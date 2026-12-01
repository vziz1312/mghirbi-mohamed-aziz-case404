package com.case404.api.controller;

import com.case404.api.dto.SolutionRequest;
import com.case404.api.dto.SolutionResponse;
import com.case404.api.service.SolutionService;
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
 * The solution editor of a case. Both endpoints are for the author (or an ADMIN) only:
 * the solution is hidden from everybody else. The user always comes from the JWT.
 */
@RestController
@RequestMapping("/api/cases/{caseId}/solution")
@Tag(name = "Solution", description = "The hidden solution of a case, defined by its author")
public class SolutionController {

    private final SolutionService service;

    public SolutionController(SolutionService service) {
        this.service = service;
    }

    @GetMapping
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "Read the solution draft of my case",
            description = "Author or ADMIN only. Returns the saved solution and a checklist of what is "
                    + "missing before the case is playable. While nothing is saved it returns an empty "
                    + "draft (null culprit, no key evidence), not a 404.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "The draft and the checklist"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token"),
            @ApiResponse(responseCode = "403", description = "Not the author of this case (and not an ADMIN)"),
            @ApiResponse(responseCode = "404", description = "No case with this id")
    })
    public SolutionResponse get(@Parameter(description = "Case id", example = "1") @PathVariable Long caseId,
                                @Parameter(hidden = true) Authentication authentication) {
        return service.get(caseId, authentication.getName());
    }

    @PutMapping
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "Define or replace the solution of my case",
            description = "Author or ADMIN only. Replaces the whole solution: the culprit (a suspect of this "
                    + "case), at least one key evidence item (all from this case) and the explanation. "
                    + "Players can accuse only when the case also has at least 2 suspects and 2 evidence items.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Solution saved; the response shows what is still missing"),
            @ApiResponse(responseCode = "400", description = "Validation error, or the culprit / an evidence item belongs to another case"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token"),
            @ApiResponse(responseCode = "403", description = "Not the author of this case (and not an ADMIN)"),
            @ApiResponse(responseCode = "404", description = "No case with this id")
    })
    public SolutionResponse put(@Parameter(description = "Case id", example = "1") @PathVariable Long caseId,
                                @Valid @RequestBody SolutionRequest request,
                                @Parameter(hidden = true) Authentication authentication) {
        return service.put(caseId, request, authentication.getName());
    }
}
