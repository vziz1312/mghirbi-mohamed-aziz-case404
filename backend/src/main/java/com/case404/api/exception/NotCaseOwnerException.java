package com.case404.api.exception;

/** Thrown when a logged-in user tries to change a case they did not write (and is not an ADMIN). */
public class NotCaseOwnerException extends RuntimeException {

    public NotCaseOwnerException() {
        super("Only the author of this case or an admin can modify it");
    }
}
