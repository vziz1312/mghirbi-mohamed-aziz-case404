package com.case404.api.dto;

import com.case404.api.model.Statement;

/** One sentence of a suspect's testimony. The id lets a player flag exactly this sentence. */
public record StatementResponse(Long id, int position, String text) {

    public static StatementResponse from(Statement s) {
        return new StatementResponse(s.getId(), s.getPosition(), s.getText());
    }
}
