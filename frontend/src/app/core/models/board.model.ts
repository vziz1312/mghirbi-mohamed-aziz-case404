/**
 * The private case board of one player on one case: the statements and evidence they pinned, the
 * connections they drew between two pins, and a short note per pin. It lives only in this browser's
 * localStorage (see core/utils/board-storage.ts) and is never sent to the API.
 * Only ids and the player's own notes are stored. The text shown for a pin always comes from the case
 * data on the page, so the board holds nothing the page did not already have.
 */

export type PinKind = 'statement' | 'evidence';

/** What a pin points at: one sentence of a suspect, or one evidence item of the case. */
export interface PinRef {
  kind: PinKind;
  id: number;
}

export interface Pin extends PinRef {
  /** The player's own words, plain text, at most MAX_NOTE_LENGTH characters. */
  note: string;
  /**
   * Where the note sits on the board wall, 0 to 100: the SHARE OF THE FREE TRAVEL, not of the whole board.
   * 0 is the left (top) edge and 100 is the right (bottom) edge with the note fully inside, so a note can
   * never leave the board whatever the width is. Clamping is just "between 0 and 100".
   */
  x: number;
  y: number;
}

/** A line between two pins. It has no direction: a-b and b-a are the same connection. */
export interface BoardLink {
  a: PinRef;
  b: PinRef;
}

export interface BoardData {
  /** Lets a later version of the app recognise (and ignore) what an older one saved. */
  version: typeof BOARD_VERSION;
  pins: Pin[];
  links: BoardLink[];
}

/** Version 2 added the position of each pin. Version 1 boards are still read (see parseBoard). */
export const BOARD_VERSION = 2;
export const LEGACY_BOARD_VERSION = 1;
export const MAX_PINS = 60;
export const MAX_LINKS = 100;
export const MAX_NOTE_LENGTH = 280;

/** The ids that exist in the case right now. A pin that is not in here is dropped. */
export interface KnownIds {
  statementIds: ReadonlySet<number>;
  evidenceIds: ReadonlySet<number>;
}

export type PinResult = 'pinned' | 'already-pinned' | 'unknown-item' | 'limit-reached' | 'board-closed';
export type ConnectResult = 'connected' | 'same-pin' | 'not-pinned' | 'already-connected' | 'limit-reached' | 'board-closed';

export function emptyBoard(): BoardData {
  return { version: BOARD_VERSION, pins: [], links: [] };
}

/** One string per pin, e.g. "statement:30". Two refs are the same pin exactly when their keys are equal. */
export function refKey(ref: PinRef): string {
  return `${ref.kind}:${ref.id}`;
}

/** One string per connection, the same whichever end is named first. */
export function linkKey(a: PinRef, b: PinRef): string {
  return [refKey(a), refKey(b)].sort().join('|');
}

/** Cuts a note to MAX_NOTE_LENGTH characters, without leaving half of an emoji or accented pair at the end. */
export function capNote(note: string): string {
  if (note.length <= MAX_NOTE_LENGTH) {
    return note;
  }
  const cut = note.slice(0, MAX_NOTE_LENGTH);
  const last = cut.charCodeAt(cut.length - 1);
  const endsInsideAPair = last >= 0xd800 && last <= 0xdbff;   // a high surrogate whose partner was cut off
  return endsInsideAPair ? cut.slice(0, -1) : cut;
}
