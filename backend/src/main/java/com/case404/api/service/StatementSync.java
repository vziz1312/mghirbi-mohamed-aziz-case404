package com.case404.api.service;

import java.util.List;
import java.util.Objects;

import com.case404.api.model.Statement;
import com.case404.api.model.Suspect;

/**
 * Keeps the testimony rows (Statement) in step with the text the author typed.
 * The text is ONE SENTENCE PER LINE. Rows are matched BY POSITION: row 0 gets line 0, row 1 line 1...
 * A row that stays keeps its id, so a player's flag on it survives an edit. Deleting a row
 * deletes the flags and contradictions that point at it (ON DELETE CASCADE), so rows are removed
 * only at the END, when the author really wrote fewer lines.
 * Known limit: inserting a line in the middle shifts the texts below it (position matching).
 * Call it inside a transaction: it reads and changes the lazy list of rows.
 */
public final class StatementSync {

    private StatementSync() {
        // only static methods
    }

    /** Lines of the text: trimmed, blank lines dropped. Handles both \n and \r\n. */
    static List<String> sentences(String text) {
        if (text == null) {
            return List.of();
        }
        return text.lines().map(String::strip).filter(line -> !line.isEmpty()).toList();
    }

    /** Makes the suspect's rows and its statement text match the typed text. */
    public static void apply(Suspect suspect, String text) {
        // null = the client did not send the field (an old client, a partial update): leave everything
        // alone. Only an explicit blank string ("" or spaces) means "clear the testimony".
        if (text == null) {
            return;
        }
        // Safety net: same text and rows already exist -> touch nothing. It protects case 001, whose
        // text is one line but whose rows are one per sentence, from being collapsed by an unchanged
        // save. A suspect with text but NO rows (made before this feature) is not skipped: it gets
        // its rows built the first time it is saved.
        if (Objects.equals(text, suspect.getStatement()) && !suspect.getStatements().isEmpty()) {
            return;
        }
        List<String> lines = sentences(text);
        List<Statement> rows = suspect.getStatements();

        for (int i = 0; i < lines.size(); i++) {
            if (i < rows.size()) {
                rows.get(i).setText(lines.get(i));      // same row, same id
                rows.get(i).setPosition(i);
            } else {
                Statement row = new Statement();        // a new line: a new row with a new id
                row.setSuspect(suspect);
                row.setPosition(i);
                row.setText(lines.get(i));
                rows.add(row);
            }
        }
        while (rows.size() > lines.size()) {            // fewer lines: drop rows from the end (orphanRemoval)
            rows.remove(rows.size() - 1);
        }
        // The text column holds the normalised lines, so text and rows cannot drift apart again
        suspect.setStatement(lines.isEmpty() ? null : String.join("\n", lines));
    }
}
