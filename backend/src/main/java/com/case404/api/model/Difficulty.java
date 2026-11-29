package com.case404.api.model;

public enum Difficulty {
    EASY(10),
    MEDIUM(20),
    HARD(30);

    private final int basePoints;

    Difficulty(int basePoints) {
        this.basePoints = basePoints;
    }

    /** Points for solving a case of this difficulty on the first attempt. */
    public int basePoints() {
        return basePoints;
    }
}
