import {
  BOARD_VERSION,
  BoardData,
  BoardLink,
  KnownIds,
  LEGACY_BOARD_VERSION,
  MAX_LINKS,
  MAX_PINS,
  Pin,
  PinKind,
  PinRef,
  capNote,
  emptyBoard,
  linkKey,
  refKey,
} from '../models/board.model';
import { clampPos, isCoord, nextFreeSlot } from './board-layout';

/**
 * Reading and writing the board in localStorage. Nothing in here ever throws: localStorage can be
 * blocked (private window, site data off) or full, and a broken browser must never break the page.
 * What is read back is NOT trusted: another version of the app, an old case, or the player
 * (devtools) may have changed it, so parseBoard checks every field.
 */

/** Same convention as the private notes: case404.notes.<username>.<caseId>. */
export function boardKey(username: string, caseId: number): string {
  return `case404.board.${username}.${caseId}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A well-formed pin reference, or null. The id must be a whole number: "30" or 30.5 are refused. */
function toRef(value: unknown): PinRef | null {
  if (!isRecord(value)) {
    return null;
  }
  const kind = value['kind'];
  const id = value['id'];
  if ((kind !== 'statement' && kind !== 'evidence') || typeof id !== 'number' || !Number.isSafeInteger(id)) {
    return null;
  }
  return { kind: kind as PinKind, id };
}

function exists(ref: PinRef, known: KnownIds): boolean {
  return ref.kind === 'statement' ? known.statementIds.has(ref.id) : known.evidenceIds.has(ref.id);
}

/**
 * Turns the stored text into a clean board. Anything wrong is dropped, never repaired by guessing:
 * bad JSON or a wrong version gives an empty board, a pin with a bad shape, a repeated pin or a pin
 * whose statement or evidence no longer exists is dropped, and so is any connection that is
 * half-missing, joins a pin to itself or repeats another one. Notes are cut to the cap.
 * Positions: a version 1 board has none, so its pins get the tidy default grid, in order. In version 2 a
 * number outside 0 to 100 is clamped, and a missing or invalid one (text, null) gets the next free place of
 * the grid: the pin is KEPT, because losing a player's note is worse than moving it.
 */
export function parseBoard(raw: string | null, known: KnownIds): BoardData {
  if (raw === null) {
    return emptyBoard();
  }
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return emptyBoard();
  }
  if (!isRecord(value) || (value['version'] !== BOARD_VERSION && value['version'] !== LEGACY_BOARD_VERSION)) {
    return emptyBoard();
  }
  const hasPositions = value['version'] === BOARD_VERSION;

  const pins: Pin[] = [];
  const pinKeys = new Set<string>();
  for (const item of Array.isArray(value['pins']) ? value['pins'] : []) {
    const ref = toRef(item);
    if (ref === null || !exists(ref, known) || pinKeys.has(refKey(ref)) || pins.length >= MAX_PINS) {
      continue;
    }
    const fields = item as Record<string, unknown>;
    const note = fields['note'];
    const x = fields['x'];
    const y = fields['y'];
    const position = hasPositions && isCoord(x) && isCoord(y) ? { x: clampPos(x), y: clampPos(y) } : nextFreeSlot(pins);
    pinKeys.add(refKey(ref));
    pins.push({ ...ref, note: typeof note === 'string' ? capNote(note) : '', ...position });
  }

  const links: BoardLink[] = [];
  const linkKeys = new Set<string>();
  for (const item of Array.isArray(value['links']) ? value['links'] : []) {
    if (!isRecord(item)) {
      continue;
    }
    const a = toRef(item['a']);
    const b = toRef(item['b']);
    if (a === null || b === null || refKey(a) === refKey(b) || links.length >= MAX_LINKS) {
      continue;
    }
    // Both ends must be pins that survived the checks above
    if (!pinKeys.has(refKey(a)) || !pinKeys.has(refKey(b)) || linkKeys.has(linkKey(a, b))) {
      continue;
    }
    linkKeys.add(linkKey(a, b));
    links.push({ a, b });
  }
  return { version: BOARD_VERSION, pins, links };
}

/**
 * Reads and cleans the board saved under `key`. `storageWorks` is false when the browser refused to
 * answer at all, so the page can say that this board will not be saved.
 */
export function readBoard(key: string, known: KnownIds): { data: BoardData; storageWorks: boolean } {
  let raw: string | null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    return { data: emptyBoard(), storageWorks: false };
  }
  return { data: parseBoard(raw, known), storageWorks: true };
}

/** Saves the board. Returns false (and throws nothing) when the browser refuses: blocked, or full. */
export function writeBoard(key: string, data: BoardData): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
