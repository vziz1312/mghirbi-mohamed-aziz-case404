import { MAX_NOTE_LENGTH, capNote, emptyBoard, linkKey, refKey } from './board.model';

describe('board model helpers', () => {
  it('an empty board has the current version and nothing in it', () => {
    expect(emptyBoard()).toEqual({ version: 1, pins: [], links: [] });
  });

  it('refKey tells a statement and an evidence item with the same id apart', () => {
    expect(refKey({ kind: 'statement', id: 3 })).toBe('statement:3');
    expect(refKey({ kind: 'evidence', id: 3 })).toBe('evidence:3');
  });

  it('linkKey is the same whichever end comes first', () => {
    const a = { kind: 'statement', id: 30 } as const;
    const b = { kind: 'evidence', id: 11 } as const;

    expect(linkKey(a, b)).toBe(linkKey(b, a));
    expect(linkKey(a, b)).not.toBe(linkKey(a, { kind: 'evidence', id: 12 }));
  });

  it('capNote keeps a short note as it is', () => {
    expect(capNote('')).toBe('');
    expect(capNote('Elena lied about the time.')).toBe('Elena lied about the time.');
    expect(capNote('x'.repeat(MAX_NOTE_LENGTH))).toHaveLength(MAX_NOTE_LENGTH);
  });

  it('capNote cuts a long note to exactly the cap', () => {
    expect(capNote('x'.repeat(MAX_NOTE_LENGTH + 50))).toHaveLength(MAX_NOTE_LENGTH);
  });

  it('capNote does not leave half of a two-part character at the end', () => {
    // "😀" is two UTF-16 units; the cap falls between them, so the lone first half must go
    const note = 'x'.repeat(MAX_NOTE_LENGTH - 1) + '😀';

    const capped = capNote(note);

    expect(capped).toBe('x'.repeat(MAX_NOTE_LENGTH - 1));
  });
});
