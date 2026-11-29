package com.case404.api.controller;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.case404.api.dto.FlagRequest;
import com.case404.api.dto.FlagResponse;
import com.case404.api.dto.MyFlagsResponse;
import com.case404.api.service.ContradictionFlagService;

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
@Tag(name = "Contradiction flags",
        description = "Flag a contradiction between a statement and an evidence item, checked by the server")
public class ContradictionFlagController {

    private final ContradictionFlagService service;

    public ContradictionFlagController(ContradictionFlagService service) {
        this.service = service;
    }

    @PostMapping("/flag")
    @Operation(summary = "Flag a contradiction",
            description = "Says that a statement is contradicted by an evidence item. The server compares the pair "
                    + "with its hidden list and answers only correct=true/false and the wrong flags left. "
                    + "It never returns the explanation or the real pair. 5 wrong flags per user per case; "
                    + "flagging again a pair already flagged costs nothing. Flags give no points.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Flag checked (correct or not)"),
            @ApiResponse(responseCode = "400", description = "Validation error, or statement/evidence not from this case"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token"),
            @ApiResponse(responseCode = "403", description = "You are the author of this case"),
            @ApiResponse(responseCode = "404", description = "No case with this id"),
            @ApiResponse(responseCode = "409", description = "Case already solved by you, or no wrong flags left")
    })
    public FlagResponse flag(@Parameter(description = "Case id", example = "1") @PathVariable Long caseId,
                             @Valid @RequestBody FlagRequest request,
                             @Parameter(hidden = true) Authentication authentication) {
        return service.flag(caseId, authentication.getName(), request);
    }

    @GetMapping("/my-flags")
    @Operation(summary = "My found contradictions",
            description = "Only the CORRECT flags of the logged-in user on this case (statement id and evidence id), "
                    + "plus the wrong flags left. Wrong flags and explanations are never returned.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Contradictions found by the logged-in user"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token"),
            @ApiResponse(responseCode = "404", description = "No case with this id")
    })
    public MyFlagsResponse myFlags(@Parameter(description = "Case id", example = "1") @PathVariable Long caseId,
                                   @Parameter(hidden = true) Authentication authentication) {
        return service.myFlags(caseId, authentication.getName());
    }
}
