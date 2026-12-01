package com.case404.api.exception;

/**
 * Thrown (409) when someone tries to delete the culprit suspect or a key evidence item of a case's
 * solution. Only ever thrown AFTER the ownership check, so a stranger gets a 403 and learns nothing
 * about what the solution contains.
 */
public class SolutionPartInUseException extends RuntimeException {

    public SolutionPartInUseException(String message) {
        super(message);
    }
}
