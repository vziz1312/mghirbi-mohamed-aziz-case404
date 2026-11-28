package com.case404.api.exception;

public class DuplicateCaseCodeException extends RuntimeException {

    public DuplicateCaseCodeException(String code) {
        super("A case with number " + code + " already exists");
    }
}
