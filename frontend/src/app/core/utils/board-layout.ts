/**
 * Where notes sit on the board wall. Pure functions, no DOM: positions are 0 to 100, the share of the
 * free travel (see Pin.x), so keeping a note inside the board is only keeping a number between 0 and 100.
 */

export const POS_MIN = 0;
export const POS_MAX = 100;

/** What one arrow key press moves a note, in percent of the free travel, and with Shift held. */
export const STEP = 2;
export const BIG_STEP = 10;

export interface Position {
  x: number;
  y: number;
}

// The tidy default grid: 5 columns, 4 rows (20 places), spaced so that notes on the smallest board
// (44rem wide, 3:2) do not overlap. The next "layers" of 20 places are shifted by a few percent, so even
// a full board of 60 pins never puts two notes on the same spot.
const COLUMNS = 5;
const ROWS = 4;
const MARGIN = 4;
const COLUMN_STEP = 23;
const ROW_STEP = 25;
const LAYER_SHIFT = 3;

/** A position counts as "taken" when a pin is closer than this (in percent) on both axes. */
const TAKEN_DISTANCE = 1;

/** True for a real number. NaN, Infinity, text and null are not positions. */
export function isCoord(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** Keeps a position between 0 and 100 and rounds it to one decimal. `value` must be a real number (see isCoord). */
export function clampPos(value: number): number {
  return Math.round(Math.min(POS_MAX, Math.max(POS_MIN, value)) * 10) / 10;
}

/** The place number `index` of the default grid: left to right, then down, then the shifted layer. */
export function defaultSlot(index: number): Position {
  const column = index % COLUMNS;
  const row = Math.floor(index / COLUMNS) % ROWS;
  const layer = Math.floor(index / (COLUMNS * ROWS));
  return {
    x: clampPos(MARGIN + column * COLUMN_STEP + layer * LAYER_SHIFT),
    y: clampPos(MARGIN + row * ROW_STEP + layer * LAYER_SHIFT),
  };
}

/**
 * The first place of the default grid where no pin sits yet. Two places are at least 3 percent apart, so
 * one pin blocks at most one place and the search always ends within `taken.length + 1` tries.
 */
export function nextFreeSlot(taken: readonly Position[]): Position {
  for (let index = 0; index <= taken.length; index++) {
    const slot = defaultSlot(index);
    const free = taken.every((p) => Math.abs(p.x - slot.x) >= TAKEN_DISTANCE || Math.abs(p.y - slot.y) >= TAKEN_DISTANCE);
    if (free) {
      return slot;
    }
  }
  return defaultSlot(taken.length);   // not reachable, keeps the function total
}
