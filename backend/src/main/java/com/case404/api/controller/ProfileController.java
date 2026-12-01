package com.case404.api.controller;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.case404.api.dto.ProfileResponse;
import com.case404.api.dto.UpdateProfileRequest;
import com.case404.api.dto.UserResponse;
import com.case404.api.service.ProfileService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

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

    @PutMapping("/profile")
    @Operation(summary = "Edit my profile",
            description = "Sets the display name and the avatar of the logged-in user, and nothing else "
                    + "(username, email, role and password can not change here; extra fields are ignored). "
                    + "displayName: max 40 characters, no control or invisible characters, trimmed; empty or "
                    + "blank removes it. avatar: one of magnifier, fedora, key, lantern, keyhole, pocket-watch, "
                    + "quill, stamp, or null for the initial. Returns the updated user.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Profile updated, the user is returned"),
            @ApiResponse(responseCode = "400", description = "Validation error (see the errors field)"),
            @ApiResponse(responseCode = "401", description = "Missing, invalid or expired token")
    })
    public UserResponse updateProfile(@Valid @RequestBody UpdateProfileRequest request,
                                      @Parameter(hidden = true) Authentication authentication) {
        return service.updateProfile(authentication.getName(), request);
    }
}
