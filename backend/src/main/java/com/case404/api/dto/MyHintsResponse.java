package com.case404.api.dto;

import java.util.List;

/** The hints this player has already revealed (in order), and how many the case has. */
public record MyHintsResponse(List<String> revealed, int total) {
}
