/**
 * The geometry of the red strings between two notes. Pure functions, no DOM: the board surface measures
 * the wall and a note once (in pixels) and these turn a position (0 to 100, see Pin.x) into a point and
 * two points into an SVG path.
 */

export interface Size {
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

/** The pin head sits at the top centre of a note, this share of the note height below its top edge. */
export const HEAD_INSET = 0.08;

/** A string sags (hangs down) by 12% of its length, but never less than 8 px and never more than 60 px. */
export const SAG_RATIO = 0.12;
export const MIN_SAG = 8;
export const MAX_SAG = 60;

/** Where the pin head of a note is, in pixels from the top left corner of the wall. */
export function pinHead(place: Point, board: Size, note: Size): Point {
  // The place is a share of the FREE travel (the board minus the note), as in the CSS that draws the note
  const freeWidth = Math.max(0, board.width - note.width);
  const freeHeight = Math.max(0, board.height - note.height);
  return {
    x: (place.x / 100) * freeWidth + note.width / 2,
    y: (place.y / 100) * freeHeight + note.height * HEAD_INSET,
  };
}

/** How far the middle of a string hangs down for a string of this length, in pixels. */
export function sagFor(distance: number): number {
  if (!Number.isFinite(distance)) {
    return MIN_SAG;
  }
  return Math.min(MAX_SAG, Math.max(MIN_SAG, distance * SAG_RATIO));
}

export interface StringCurve {
  start: Point;
  control: Point;
  end: Point;
}

const round1 = (value: number): number => Math.round(value * 10) / 10;

/**
 * A quadratic Bézier from one pin head to the other, its control point under the middle of the two
 * (so the string hangs down, like a real one). The two ends are put in a fixed order first, so a to b and
 * b to a give the same curve. Returns null when a number is not real. Two heads on the same spot are fine:
 * the string is then a small loop of the minimum sag, never NaN.
 */
export function stringCurve(a: Point, b: Point): StringCurve | null {
  if (![a.x, a.y, b.x, b.y].every(Number.isFinite)) {
    return null;
  }
  const [start, end] = a.x < b.x || (a.x === b.x && a.y <= b.y) ? [a, b] : [b, a];
  const sag = sagFor(Math.hypot(end.x - start.x, end.y - start.y));
  return {
    start: { x: round1(start.x), y: round1(start.y) },
    control: { x: round1((start.x + end.x) / 2), y: round1((start.y + end.y) / 2 + sag) },   // SVG y grows downwards
    end: { x: round1(end.x), y: round1(end.y) },
  };
}

/** The `d` of the SVG path of a string, or an empty string when a number is not real. */
export function stringPath(a: Point, b: Point): string {
  const curve = stringCurve(a, b);
  if (curve === null) {
    return '';
  }
  const { start, control, end } = curve;
  return `M ${start.x} ${start.y} Q ${control.x} ${control.y} ${end.x} ${end.y}`;
}
