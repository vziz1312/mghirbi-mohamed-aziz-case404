package com.case404.api.controller;

import com.case404.api.dto.EvidenceRequest;
import com.case404.api.dto.EvidenceResponse;
import com.case404.api.service.EvidenceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/evidence")
@Tag(name = "Evidence", description = "Physical evidence collected for a case")
public class EvidenceController {

    private final EvidenceService service;

    public EvidenceController(EvidenceService service) {
        this.service = service;
    }

    // The two GETs are public. bearerAuth is listed so Swagger UI sends the token when you have one.
    @GetMapping
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "List evidence",
            description = "Returns all evidence, or only the items of one case when caseId is given. "
                    + "Public: the token is optional. redHerring is present only for the author of the "
                    + "item's case, an ADMIN, or a player who has solved that case.")
    @ApiResponse(responseCode = "200", description = "List of evidence items (possibly empty)")
    public List<EvidenceResponse> list(
            @Parameter(description = "Only return the evidence of this case", example = "1")
            @RequestParam(required = false) Long caseId,
            @Parameter(hidden = true) Authentication authentication) {
        return service.findAll(caseId, viewer(authentication));
    }

    @GetMapping("/{id}")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "Get one evidence item",
            description = "Public: the token is optional. redHerring is present only for the author of the "
                    + "item's case, an ADMIN, or a player who has solved that case.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Evidence found"),
            @ApiResponse(responseCode = "404", description = "No evidence with this id")
    })
    public EvidenceResponse get(@Parameter(description = "Evidence id", example = "1") @PathVariable Long id,
                                @Parameter(hidden = true) Authentication authentication) {
        return service.findById(id, viewer(authentication));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "Log a new evidence item",
            description = "Only the author of the case in caseId or an ADMIN can do it. "
                    + "redHerring is optional and false when omitted.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Evidence created"),
            @ApiResponse(responseCode = "400", description = "Validation error"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token"),
            @ApiResponse(responseCode = "403", description = "Not the author of this case (and not an ADMIN)"),
            @ApiResponse(responseCode = "404", description = "The case in caseId does not exist")
    })
    public EvidenceResponse create(@Valid @RequestBody EvidenceRequest request,
                                   @Parameter(hidden = true) Authentication authentication) {
        return service.create(request, authentication.getName());
    }

    @PutMapping("/{id}")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "Update an evidence item",
            description = "Replaces the fields of an item. The item stays in its original case. "
                    + "redHerring is the exception: when omitted, it keeps its current value. "
                    + "Only the author of that case or an ADMIN can do it.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Evidence updated"),
            @ApiResponse(responseCode = "400", description = "Validation error"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token"),
            @ApiResponse(responseCode = "403", description = "Not the author of this case (and not an ADMIN)"),
            @ApiResponse(responseCode = "404", description = "No evidence with this id")
    })
    public EvidenceResponse update(@Parameter(description = "Evidence id", example = "1") @PathVariable Long id,
                                   @Valid @RequestBody EvidenceRequest request,
                                   @Parameter(hidden = true) Authentication authentication) {
        return service.update(id, request, authentication.getName());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "Delete an evidence item",
            description = "Only the author of the item's case or an ADMIN can do it. "
                    + "Key evidence of the case's solution cannot be deleted: change the solution first.")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Evidence deleted"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token"),
            @ApiResponse(responseCode = "403", description = "Not the author of this case (and not an ADMIN)"),
            @ApiResponse(responseCode = "404", description = "No evidence with this id"),
            @ApiResponse(responseCode = "409", description = "This evidence is part of the solution")
    })
    public void delete(@Parameter(description = "Evidence id", example = "1") @PathVariable Long id,
                       @Parameter(hidden = true) Authentication authentication) {
        service.delete(id, authentication.getName());
    }

    /** The username on a public GET, or null: Spring gives no Authentication to an anonymous caller. */
    private static String viewer(Authentication authentication) {
        return authentication == null ? null : authentication.getName();
    }
}
