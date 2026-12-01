import {
  HEAD_INSET,
  MAX_SAG,
  MIN_SAG,
  Point,
  Size,
  pinHead,
  sagFor,
  stringCurve,
  stringPath,
} from './board-strings';

// A board that is NOT square, so that swapping x and y shows
const BOARD: Size = { width: 1000, height: 600 };
const NOTE: Size = { width: 200, height: 100 };

describe('board strings', () => {
  describe('pinHead', () => {
    it('is at the top centre of the note, a little below its top edge', () => {
      expect(pinHead({ x: 0, y: 0 }, BOARD, NOTE)).toEqual({ x: 100, y: 100 * HEAD_INSET });
    });

    it('follows the free travel, not the whole board: 100 is the far corner with the note fully inside', () => {
      expect(pinHead({ x: 100, y: 100 }, BOARD, NOTE)).toEqual({ x: 900, y: 500 + 100 * HEAD_INSET });
    });

    it('uses x for across and y for down', () => {
      expect(pinHead({ x: 100, y: 0 }, BOARD, NOTE)).toEqual({ x: 900, y: 8 });
      expect(pinHead({ x: 0, y: 100 }, BOARD, NOTE)).toEqual({ x: 100, y: 508 });
      expect(pinHead({ x: 50, y: 50 }, BOARD, NOTE)).toEqual({ x: 500, y: 258 });
    });

    it('moves in proportion to the percent', () => {
      const a = pinHead({ x: 25, y: 25 }, BOARD, NOTE);
      const b = pinHead({ x: 75, y: 75 }, BOARD, NOTE);

      expect(b.x - a.x).toBe(400);   // half of the 800 px of travel across
      expect(b.y - a.y).toBe(250);   // half of the 500 px of travel down
    });

    it('is the centre line when the note is as big as the board, or bigger: no NaN, no negative travel', () => {
      expect(pinHead({ x: 100, y: 100 }, NOTE, NOTE)).toEqual({ x: 100, y: 8 });
      expect(pinHead({ x: 100, y: 100 }, { width: 50, height: 50 }, NOTE)).toEqual({ x: 100, y: 8 });
    });
  });

  describe('sagFor', () => {
    it.each([
      [0, MIN_SAG],
      [10, MIN_SAG],   // 1.2 px of sag would be a straight line: the minimum applies
      [66, MIN_SAG],   // 7.9
      [100, 12],
      [400, 48],
      [500, MAX_SAG],
      [5000, MAX_SAG],
      [1e12, MAX_SAG],
    ])('a string %s px long hangs %s px', (distance, expected) => {
      expect(sagFor(distance)).toBeCloseTo(expected, 5);
    });

    it.each([NaN, Infinity, -Infinity])('%s is the minimum, not NaN', (distance) => {
      expect(sagFor(distance)).toBe(MIN_SAG);
    });
  });

  describe('stringCurve', () => {
    it('hangs DOWN: the control point is under the middle of the two ends (SVG y grows downwards)', () => {
      const curve = stringCurve({ x: 100, y: 100 }, { x: 500, y: 100 })!;

      expect(curve.control.x).toBe(300);
      expect(curve.control.y).toBeGreaterThan(100);
      expect(curve.control.y).toBe(100 + 48);   // 400 px long: 12% = 48 px
    });

    it('hangs down for every direction of the string, also for a vertical one', () => {
      const vertical = stringCurve({ x: 300, y: 50 }, { x: 300, y: 450 })!;
      const rising = stringCurve({ x: 100, y: 400 }, { x: 500, y: 100 })!;

      expect(vertical.control.y).toBe(250 + 48);
      expect(rising.control.y).toBeGreaterThan((400 + 100) / 2);
    });

    it('keeps both ends where they are', () => {
      const curve = stringCurve({ x: 100.04, y: 200 }, { x: 640, y: 33.33 })!;

      expect(curve.start).toEqual({ x: 100, y: 200 });
      expect(curve.end).toEqual({ x: 640, y: 33.3 });
    });

    it('is the same string whichever end is named first', () => {
      const a: Point = { x: 120, y: 340 };
      const b: Point = { x: 780, y: 90 };

      expect(stringCurve(a, b)).toEqual(stringCurve(b, a));
      expect(stringPath(a, b)).toBe(stringPath(b, a));
    });

    it('is the same string for two ends at the same x too, and for ends that are the same point', () => {
      expect(stringPath({ x: 5, y: 10 }, { x: 5, y: 90 })).toBe(stringPath({ x: 5, y: 90 }, { x: 5, y: 10 }));
      expect(stringPath({ x: 5, y: 5 }, { x: 5, y: 5 })).toBe('M 5 5 Q 5 13 5 5');
    });

    it('never gives NaN when two notes overlap exactly: a small loop of the minimum sag', () => {
      const curve = stringCurve({ x: 321, y: 123 }, { x: 321, y: 123 })!;

      expect(curve.control).toEqual({ x: 321, y: 123 + MIN_SAG });
      expect(Object.values(curve).flatMap((p) => [p.x, p.y]).every(Number.isFinite)).toBe(true);
    });

    it('a very long string sags no more than the maximum', () => {
      const curve = stringCurve({ x: 0, y: 0 }, { x: 4000, y: 0 })!;

      expect(curve.control).toEqual({ x: 2000, y: MAX_SAG });
    });

    it('a short string sags at least the minimum', () => {
      expect(stringCurve({ x: 0, y: 0 }, { x: 20, y: 0 })!.control).toEqual({ x: 10, y: MIN_SAG });
    });

    it.each([
      [NaN, 0], [Infinity, 0], [0, -Infinity], [0, NaN],
    ])('is null when a number is not real (%s, %s)', (x, y) => {
      expect(stringCurve({ x, y }, { x: 10, y: 10 })).toBeNull();
      expect(stringCurve({ x: 10, y: 10 }, { x, y })).toBeNull();
    });
  });

  describe('stringPath', () => {
    it('writes the curve as an SVG path: Move to the start, Quadratic through the control to the end', () => {
      expect(stringPath({ x: 100, y: 100 }, { x: 500, y: 100 })).toBe('M 100 100 Q 300 148 500 100');
    });

    it('is an empty path when a number is not real, so the string is simply not drawn', () => {
      expect(stringPath({ x: NaN, y: 0 }, { x: 1, y: 1 })).toBe('');
    });

    it('gives a finite, well-formed path for 100 strings between 60 notes at random places', () => {
      let seed = 7;
      const next = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 100;   // deterministic, 0 to 100
      const heads = Array.from({ length: 60 }, () => pinHead({ x: next(), y: next() }, BOARD, NOTE));

      for (let i = 0; i < 100; i++) {
        const path = stringPath(heads[i % 60], heads[(i * 7 + 3) % 60]);

        expect(path).toMatch(/^M -?\d+(\.\d)? -?\d+(\.\d)? Q -?\d+(\.\d)? -?\d+(\.\d)? -?\d+(\.\d)? -?\d+(\.\d)?$/);
        expect(path).not.toContain('NaN');
      }
    });
  });
});
