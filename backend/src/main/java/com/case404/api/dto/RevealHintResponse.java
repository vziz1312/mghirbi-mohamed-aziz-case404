package com.case404.api.dto;

/** ONE hint: its number, its text, and how many hints the case has. */
public record RevealHintResponse(int index, String hint, int total) {
}
