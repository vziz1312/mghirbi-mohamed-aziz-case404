package com.case404.api.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Body of PUT /api/users/me/profile. It has exactly these two fields on purpose: username, email, role
 * and password are not part of it, so they can not be changed here (an extra JSON field is ignored).
 */
public record UpdateProfileRequest(
        @Schema(description = "Name shown instead of the username. Max 40 characters, no control or invisible "
                + "characters. Empty or only spaces = remove it. The length counts what is sent, before trimming.",
                example = "Nora Vale", nullable = true)
        @Size(max = 40, message = "Display name must be at most 40 characters")
        // \p{Cc} control, \p{Cf} invisible/format (zero-width, right-to-left override), \p{Zl}/\p{Zp} line and paragraph separators
        @Pattern(regexp = "^[^\\p{Cc}\\p{Cf}\\p{Zl}\\p{Zp}]*$",
                message = "Display name must not contain control or invisible characters")
        String displayName,

        @Schema(description = "Key of a preset glyph: magnifier, fedora, key, lantern, keyhole, pocket-watch, "
                + "quill or stamp. Null = show the initial.", example = "magnifier", nullable = true)
        String avatar) {
}
