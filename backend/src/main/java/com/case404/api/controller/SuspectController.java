package com.case404.api.controller;

import java.util.List;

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

import com.case404.api.dto.SuspectRequest;
import com.case404.api.dto.SuspectResponse;
import com.case404.api.service.SuspectService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/suspects")
@Tag(name = "Suspects", description = "People of interest, attached to a case")
public class SuspectController {

    private final SuspectService service;

    public SuspectController(SuspectService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "List suspects",
            description = "Returns all suspects, or only those of one case when caseId is given.")
    @ApiResponse(responseCode = "200", description = "List of suspects (possibly empty)")
    public List<SuspectResponse> list(
            @Parameter(description = "Only return the suspects of this case", example = "1")
            @RequestParam(required = false) Long caseId) {
        return service.findAll(caseId);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get one suspect")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Suspect found"),
            @ApiResponse(responseCode = "404", description = "No suspect with this id")
    })
    public SuspectResponse get(@Parameter(description = "Suspect id", example = "1") @PathVariable Long id) {
        return service.findById(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "Add a suspect to a case",
            description = "Only the author of the case in caseId or an ADMIN can do it.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Suspect created"),
            @ApiResponse(responseCode = "400", description = "Validation error"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token"),
            @ApiResponse(responseCode = "403", description = "Not the author of this case (and not an ADMIN)"),
            @ApiResponse(responseCode = "404", description = "The case in caseId does not exist")
    })
    public SuspectResponse create(@Valid @RequestBody SuspectRequest request,
                                  @Parameter(hidden = true) Authentication authentication) {
        return service.create(request, authentication.getName());
    }

    @PutMapping("/{id}")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "Update a suspect",
            description = "Replaces the fields of a suspect. The suspect stays in its original case. "
                    + "Only the author of that case or an ADMIN can do it.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Suspect updated"),
            @ApiResponse(responseCode = "400", description = "Validation error"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token"),
            @ApiResponse(responseCode = "403", description = "Not the author of this case (and not an ADMIN)"),
            @ApiResponse(responseCode = "404", description = "No suspect with this id")
    })
    public SuspectResponse update(@Parameter(description = "Suspect id", example = "1") @PathVariable Long id,
                                  @Valid @RequestBody SuspectRequest request,
                                  @Parameter(hidden = true) Authentication authentication) {
        return service.update(id, request, authentication.getName());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "Delete a suspect",
            description = "Only the author of the suspect's case or an ADMIN can do it. "
                    + "The culprit of the case's solution cannot be deleted: change the solution first.")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Suspect deleted"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token"),
            @ApiResponse(responseCode = "403", description = "Not the author of this case (and not an ADMIN)"),
            @ApiResponse(responseCode = "404", description = "No suspect with this id"),
            @ApiResponse(responseCode = "409", description = "This suspect is the culprit of the solution")
    })
    public void delete(@Parameter(description = "Suspect id", example = "1") @PathVariable Long id,
                       @Parameter(hidden = true) Authentication authentication) {
        service.delete(id, authentication.getName());
    }
}
