package com.case404.api.exception;

/** The username or the email is already used by another account (HTTP 409). */
public class DuplicateUserException extends RuntimeException {

    public DuplicateUserException(String message) {
        super(message);
    }
}
