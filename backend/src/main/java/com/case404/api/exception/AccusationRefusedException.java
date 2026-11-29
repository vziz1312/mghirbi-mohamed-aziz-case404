package com.case404.api.exception;

import org.springframework.http.HttpStatus;

/**
 * Thrown when an accusation cannot be processed: 400 (ids from another case),
 * 403 (author of the case), 409 (already solved, locked, or case not playable).
 */
public class AccusationRefusedException extends RuntimeException {

    private final HttpStatus status;

    public AccusationRefusedException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public HttpStatus getStatus() {
        return status;
    }
}
