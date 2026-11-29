package com.case404.api.controller;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.case404.api.dto.ProfileResponse;
import com.case404.api.service.ProfileService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

/** The account page data. There is no id in the path: a user can only ever read their own profile. */
@RestController
@RequestMapping("/api/users/me")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Profile", description = "The account page of the logged-in user")
public class ProfileController {

    private final ProfileService service;

    public ProfileController(ProfileService service) {
        this.service = service;
    }

    @GetMapping("/profile")
    @Operation(summary = "My profile",
            description = "Total points, cases solved and created, the list of solved cases (most recent first) "
                    + "and the heatmap data: cases solved per UTC day over the last 365 days (days with 0 are "
                    + "omitted). A case counts once per user, at its earliest correct attempt. "
                    + "Only the logged-in user's own results: no email, no solution, no data of other users.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "The profile of the logged-in user"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token")
    })
    public ProfileResponse profile(@Parameter(hidden = true) Authentication authentication) {
        return service.profile(authentication.getName());
    }
}
