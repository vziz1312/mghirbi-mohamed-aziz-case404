package com.case404.api.exception;

public class ResourceNotFoundException extends RuntimeException {

    public ResourceNotFoundException(String what, Long id) {
        super(what + " " + id + " not found");
    }

    /** For things that are not looked up by id, like a user found by username. */
    public ResourceNotFoundException(String message) {
        super(message);
    }
}
