package com.case404.api.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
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
@Operation(summary = "Open a new case",
            description = "Creates a case. The case number (code) must be unique.")
@ApiResponses({
            @ApiResponse(responseCode = "201", description = "Case created"),
            @ApiResponse(responseCode = "400", description = "Validation error (see the errors field)"),
            @ApiResponse(responseCode = "409", description = "Case number already used")
    })
public CaseResponse create(@Valid @RequestBody CaseRequest request) {
        return service.create(request);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update a case", description = "Replaces all the fields of an existing case.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Case updated"),
            @ApiResponse(responseCode = "400", description = "Validation error"),
            @ApiResponse(responseCode = "404", description = "No case with this id"),
            @ApiResponse(responseCode = "409", description = "Case number already used by another case")
    })
    public CaseResponse update(@Parameter(description = "Case id", example = "1") @PathVariable Long id,
                               @Valid @RequestBody CaseRequest request) {
        return service.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete a case",
            description = "Deletes the case together with its suspects and evidence.")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Case deleted"),
            @ApiResponse(responseCode = "404", description = "No case with this id")
    })
    public void delete(@Parameter(description = "Case id", example = "1") @PathVariable Long id) {
        service.delete(id);
    }
}
