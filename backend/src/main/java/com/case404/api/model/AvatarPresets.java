package com.case404.api.model;

import java.util.List;

/**
 * The only avatars a user can pick: keys of small glyphs drawn by the frontend. There is no upload
 * and no URL, so nothing else can ever be stored. The same 8 keys exist in the frontend
 * (core/models/avatar.ts); a test on each side pins the list.
 */
public final class AvatarPresets {

    public static final List<String> KEYS = List.of(
            "magnifier", "fedora", "key", "lantern", "keyhole", "pocket-watch", "quill", "stamp");

    private AvatarPresets() {
    }

    public static boolean isValid(String key) {
        return key != null && KEYS.contains(key);
    }
}
