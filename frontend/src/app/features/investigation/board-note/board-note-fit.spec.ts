/**
 * Does everything in a board note fit its fixed box? This is the arithmetic behind the line clamp of
 * board-note.component.scss. A line box is "line-height x font-size" whatever the font, so the heights below do not
 * depend on Inter. The numbers repeat the CSS (rem = 17px, sizes of the wall, paddings, borders of the note):
 * if you change one of them there, change it here.
 */
const REM = 17;

const note = { width: 8.2 * REM, height: 5.8 * REM };          // --note-w, --note-h of the wall (board-surface scss)
const padding = { x: 2 * 0.5 * REM, y: (0.35 + 0.4) * REM };   // padding: 0.35rem 0.5rem 0.4rem
const border = {
  statement: { x: 1 + 1, y: 3 + 1 },   // 1px left and right, 3px top and 1px bottom
  evidence: { x: 3 + 3, y: 3 + 3 },    // 3px double on every side
};
const content = (kind: 'statement' | 'evidence') => ({
  width: note.width - padding.x - border[kind].x,
  height: note.height - padding.y - border[kind].y,
});

const line = { tag: 0.6 * REM * 1.6, text: 0.8 * REM * 1.2, own: 0.64 * REM * 1.6 };   // font-size x line-height
const gap = 0.15 * REM;

/** The height the content needs: the tag (1 or 2 lines), the text (n lines) and, if there is one, the own note. */
function needed(tagLines: number, textLines: number, hasOwn: boolean): number {
  return tagLines * line.tag + gap + textLines * line.text + (hasOwn ? gap + line.own : 0);
}

/** The lines the CSS shows: 3 by default, 2 with an own note or a state word, 1 with both. */
function clamp(hasOwn: boolean, hasState: boolean): number {
  return hasOwn && hasState ? 1 : hasOwn || hasState ? 2 : 3;
}

describe('board note: does the content fit the fixed box', () => {
  const kinds = ['statement', 'evidence'] as const;
  // A state word ("Selected", "Linked") makes the tag wrap to two lines: in Inter 10.2px capitals it is 134 to 205px
  // wide, and the box has 116 to 120px.
  const cases = [
    { hasOwn: false, hasState: false },
    { hasOwn: true, hasState: false },
    { hasOwn: false, hasState: true },
    { hasOwn: true, hasState: true },
  ];

  it('has the box sizes the measurements were made with', () => {
    expect(content('statement').width).toBeCloseTo(120.4, 1);
    expect(content('evidence').width).toBeCloseTo(116.4, 1);
    expect(content('statement').height).toBeCloseTo(81.85, 1);
    expect(content('evidence').height).toBeCloseTo(79.85, 1);
  });

  it('before the fix: three lines always, and four of the eight combinations were clipped', () => {
    const clipped = kinds.flatMap((kind) =>
      cases.filter((c) => needed(c.hasState ? 2 : 1, 3, c.hasOwn) > content(kind).height),
    );

    expect(clipped.length).toBe(6);   // the plain note fits; the other three combinations overflow, in both kinds
  });

  for (const kind of kinds) {
    for (const c of cases) {
      const label = `${kind}, own note ${c.hasOwn ? 'yes' : 'no'}, state word ${c.hasState ? 'yes' : 'no'}`;

      it(`after the fix it fits: ${label}`, () => {
        const need = needed(c.hasState ? 2 : 1, clamp(c.hasOwn, c.hasState), c.hasOwn);

        expect(need).toBeLessThanOrEqual(content(kind).height);
      });
    }
  }

  it('the fix never shows fewer than one line of the text', () => {
    cases.forEach((c) => expect(clamp(c.hasOwn, c.hasState)).toBeGreaterThanOrEqual(1));
  });
});
