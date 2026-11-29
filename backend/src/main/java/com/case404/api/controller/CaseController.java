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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.case404.api.dto.CaseRequest;
import com.case404.api.dto.CaseResponse;
import com.case404.api.service.CaseFileService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/cases")
@Tag(name = "Cases", description = "Criminal cases under investigation")
public class CaseController {

    private final CaseFileService service;

    public CaseController(CaseFileService service) {
        this.service = service;
    }

@GetMapping
@Operation(summary = "List all cases",
        description = "Returns every case with the number of suspects and evidence items it holds.")
@ApiResponse(responseCode = "200", description = "List of cases (possibly empty)")
public List<CaseResponse> list() {
        return service.findAll();
}

@GetMapping("/mine")
@SecurityRequirement(name = "bearerAuth")
@Operation(summary = "My cases",
        description = "Returns the cases written by the logged-in user.")
@ApiResponses({
        @ApiResponse(responseCode = "200", description = "Cases of the logged-in user (possibly empty)"),
        @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token")
    })
public List<CaseResponse> mine(@Parameter(hidden = true) Authentication authentication) {
        return service.findMine(authentication.getName());
}

@GetMapping("/{id}")
@Operation(summary = "Get one case", description = "Returns the case with the given id.")
@ApiResponses({
        @ApiResponse(responseCode = "200", description = "Case found"),
        @ApiResponse(responseCode = "404", description = "No case with this id")
    })
public CaseResponse get(@Parameter(description = "Case id", example = "1") @PathVariable Long id) {
        return service.findById(id);
    }

@PostMapping
@ResponseStatus(HttpStatus.CREATED)
@SecurityRequirement(name = "bearerAuth")
@Operation(summary = "Open a new case",
            description = "Creates a case. The case number (code) must be unique. "
                    + "The author is the logged-in user (taken from the token).")
@ApiResponses({
            @ApiResponse(responseCode = "201", description = "Case created"),
            @ApiResponse(responseCode = "400", description = "Validation error (see the errors field)"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token"),
            @ApiResponse(responseCode = "409", description = "Case number already used")
    })
public CaseResponse create(@Valid @RequestBody CaseRequest request,
                           @Parameter(hidden = true) Authentication authentication) {
        return service.create(request, authentication.getName());
    }

    @PutMapping("/{id}")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "Update a case",
            description = "Replaces all the fields of an existing case. Only its author or an ADMIN can do it.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Case updated"),
            @ApiResponse(responseCode = "400", description = "Validation error"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token"),
            @ApiResponse(responseCode = "403", description = "Not the author of this case (and not an ADMIN)"),
            @ApiResponse(responseCode = "404", description = "No case with this id"),
            @ApiResponse(responseCode = "409", description = "Case number already used by another case")
    })
    public CaseResponse update(@Parameter(description = "Case id", example = "1") @PathVariable Long id,
                               @Valid @RequestBody CaseRequest request,
                               @Parameter(hidden = true) Authentication authentication) {
        return service.update(id, request, authentication.getName());
    }

    @DeleteMapping("/{id}")
    @SecurityRequirement(name = "bearerAuth")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete a case",
            description = "Deletes the case together with its suspects and evidence. "
                    + "Only its author or an ADMIN can do it.")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Case deleted"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token"),
            @ApiResponse(responseCode = "403", description = "Not the author of this case (and not an ADMIN)"),
            @ApiResponse(responseCode = "404", description = "No case with this id")
    })
    public void delete(@Parameter(description = "Case id", example = "1") @PathVariable Long id,
                       @Parameter(hidden = true) Authentication authentication) {
        service.delete(id, authentication.getName());
    }
}
