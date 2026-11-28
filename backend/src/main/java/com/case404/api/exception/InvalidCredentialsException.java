package com.case404.api.exception;

/** Wrong username or password at login (HTTP 401). */
public class InvalidCredentialsException extends RuntimeException {

    public InvalidCredentialsException() {
        super("Invalid username or password");
    }
}
