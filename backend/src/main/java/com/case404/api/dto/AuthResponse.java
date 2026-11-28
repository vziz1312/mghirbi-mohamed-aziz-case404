package com.case404.api.dto;

/** Answer of a successful login: the JWT to send back as "Authorization: Bearer <token>". */
public record AuthResponse(String token, String tokenType, long expiresInSeconds, UserResponse user) {
}
