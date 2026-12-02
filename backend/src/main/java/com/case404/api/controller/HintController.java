package com.case404.api.controller;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.case404.api.dto.HintsRequest;
import com.case404.api.dto.HintsResponse;
import com.case404.api.dto.MyHintsResponse;
import com.case404.api.dto.RevealHintRequest;
import com.case404.api.dto.RevealHintResponse;
import com.case404.api.service.HintService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

/**
 * Hints of a case. /hints is the author's side (the whole list); /hints/reveal and /my-hints are
 * the player's side (only what that player revealed). Every endpoint needs a token and the user
 * always comes from it, never from the body.
 */
@RestController
@RequestMapping("/api/cases/{caseId}")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Hints", description = "Up to 3 hints per case, revealed by a player one at a time")
public class HintController {

    private final HintService service;

    public HintController(HintService service) {
        this.service = service;
    }

    @GetMapping("/hints")
    @Operation(summary = "Read all the hints of my case",
            description = "Author or ADMIN only. Returns every hint in order, an empty list when there is none.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "All the hints"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token"),
            @ApiResponse(responseCode = "403", description = "Not the author of this case (and not an ADMIN)"),
            @ApiResponse(responseCode = "404", description = "No case with this id")
    })
    public HintsResponse getAll(@Parameter(description = "Case id", example = "1") @PathVariable Long caseId,
                                @Parameter(hidden = true) Authentication authentication) {
        return service.getAll(caseId, authentication.getName());
    }

    @PutMapping("/hints")
    @Operation(summary = "Define or replace the hints of my case",
            description = "Author or ADMIN only. Replaces the whole list: 0 to 3 hints, each 1 to 200 "
                    + "characters, in the order players reveal them. An empty list removes every hint. "
                    + "Players keep the number of hints they already revealed.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Hints saved"),
            @ApiResponse(responseCode = "400", description = "Validation error (see the errors field)"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token"),
            @ApiResponse(responseCode = "403", description = "Not the author of this case (and not an ADMIN)"),
            @ApiResponse(responseCode = "404", description = "No case with this id")
    })
    public HintsResponse replace(@Parameter(description = "Case id", example = "1") @PathVariable Long caseId,
                                 @Valid @RequestBody HintsRequest request,
                                 @Parameter(hidden = true) Authentication authentication) {
        return service.replace(caseId, request, authentication.getName());
    }

    @PostMapping("/hints/reveal")
    @Operation(summary = "Reveal a hint",
            description = "Body {index}, starting at 1: the next hint, or one already revealed. Returns only "
                    + "that hint. Asking again for a revealed hint changes nothing. The author cannot reveal "
                    + "hints on their own case.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "The asked hint, and how many the case has"),
            @ApiResponse(responseCode = "400", description = "Validation error: index missing or not from 1 to 3"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token"),
            @ApiResponse(responseCode = "403", description = "You are the author of this case"),
            @ApiResponse(responseCode = "404", description = "No case with this id"),
            @ApiResponse(responseCode = "409", description = "No more hints, hints asked out of order, case "
                    + "already solved by you, or case not playable yet")
    })
    public RevealHintResponse reveal(@Parameter(description = "Case id", example = "1") @PathVariable Long caseId,
                                     @Valid @RequestBody RevealHintRequest request,
                                     @Parameter(hidden = true) Authentication authentication) {
        return service.reveal(caseId, request, authentication.getName());
    }

    @GetMapping("/my-hints")
    @Operation(summary = "My revealed hints",
            description = "The hints the logged-in user already revealed on this case, in order, and how many "
                    + "the case has. Hints not revealed are never returned.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Revealed hints (possibly empty) and the total"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token"),
            @ApiResponse(responseCode = "404", description = "No case with this id")
    })
    public MyHintsResponse myHints(@Parameter(description = "Case id", example = "1") @PathVariable Long caseId,
                                   @Parameter(hidden = true) Authentication authentication) {
        return service.myHints(caseId, authentication.getName());
    }
}
