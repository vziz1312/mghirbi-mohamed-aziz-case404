package com.case404.api.exception;

/** A profile value the server refuses (for example an unknown avatar). Answered as a 400 with an `errors` map. */
public class InvalidProfileException extends RuntimeException {

    private final String field;

    public InvalidProfileException(String field, String message) {
        super(message);
        this.field = field;
    }

    public String getField() {
        return field;
    }
}
