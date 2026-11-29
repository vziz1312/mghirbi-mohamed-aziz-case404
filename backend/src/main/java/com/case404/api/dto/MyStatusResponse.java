package com.case404.api.dto;

/** Where a player stands on one case. Never contains the solution. */
public record MyStatusResponse(int attemptsUsed, int attemptsLeft, boolean solved, boolean locked) {
}
