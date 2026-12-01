package com.case404.api.controller;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.case404.api.dto.AccusationRequest;
import com.case404.api.dto.AccusationResponse;
import com.case404.api.dto.MySolutionResponse;
import com.case404.api.dto.MyStatusResponse;
import com.case404.api.service.AccusationService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/cases/{caseId}")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Accusations", description = "Solve a case by accusing a suspect and citing the key evidence")
public class AccusationController {

    private final AccusationService service;

    public AccusationController(AccusationService service) {
        this.service = service;
    }

    @PostMapping("/accuse")
    @Operation(summary = "Accuse a suspect",
            description = "Correct only if the suspect is the culprit AND the cited evidence is exactly the key "
                    + "evidence (no more, no less). A wrong answer only says correct=false and the attempts left: "
                    + "it never says which part was wrong. 3 attempts per user per case. "
                    + "The explanation is returned only with a correct answer. "
                    + "A case can be accused only when it is playable: it has a solution, at least 2 suspects "
                    + "and at least 2 evidence items (see the playable flag of the case).")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Accusation checked (correct or not)"),
            @ApiResponse(responseCode = "400", description = "Validation error, or suspect/evidence not from this case"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token"),
            @ApiResponse(responseCode = "403", description = "You are the author of this case"),
            @ApiResponse(responseCode = "404", description = "No case with this id"),
            @ApiResponse(responseCode = "409", description = "Case not playable yet (the message lists what is missing), already solved, or no attempts left")
    })
    public AccusationResponse accuse(@Parameter(description = "Case id", example = "1") @PathVariable Long caseId,
                                     @Valid @RequestBody AccusationRequest request,
                                     @Parameter(hidden = true) Authentication authentication) {
        return service.accuse(caseId, authentication.getName(), request);
    }

    @GetMapping("/my-status")
    @Operation(summary = "My status on a case",
            description = "Attempts used and left, whether the case is solved, whether it is locked, and the "
                    + "points earned (null unless the user solved the case). Never returns the solution.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Status of the logged-in user on this case"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token"),
            @ApiResponse(responseCode = "404", description = "No case with this id")
    })
    public MyStatusResponse myStatus(@Parameter(description = "Case id", example = "1") @PathVariable Long caseId,
                                     @Parameter(hidden = true) Authentication authentication) {
        return service.myStatus(caseId, authentication.getName());
    }

    @GetMapping("/my-solution")
    @Operation(summary = "My solution of a case",
            description = "Points earned, attempts used, explanation and key evidence of a case the logged-in "
                    + "user has SOLVED, so the verdict survives a page refresh. Refused with 403 for anyone "
                    + "without a correct attempt on this case. Besides the accuse answer, this is the only "
                    + "place the explanation is ever returned.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "The verdict of the solved case"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token"),
            @ApiResponse(responseCode = "403", description = "The user has not solved this case"),
            @ApiResponse(responseCode = "404", description = "No case with this id")
    })
    public MySolutionResponse mySolution(@Parameter(description = "Case id", example = "1") @PathVariable Long caseId,
                                         @Parameter(hidden = true) Authentication authentication) {
        return service.mySolution(caseId, authentication.getName());
    }
}
