/**
 * The Investigation board: a private surface where the player forms a theory. This file is the whole
 * logic of it, as pure functions: each one takes a board and returns a NEW board, and changes nothing
 * else. No Angular, no storage, no HTTP, and nothing here ever says whether a theory is right.
 * A function that has nothing to do (unknown card, limit reached) returns the SAME board object.
 */

export const BOARD_VERSION = 1;

/** The board has one fixed size in pixels (it scrolls on a narrow window), so positions are plain pixels. */
export const BOARD_WIDTH = 960;
export const BOARD_HEIGHT = 640;

/** Each kind of card has a fixed size, so a card can be kept inside the board without measuring the page. */
export const CARD_SIZES = {
  suspect: { width: 160, height: 80 },
  evidence: { width: 160, height: 96 },
  note: { width: 176, height: 128 },
} as const;

export const MAX_CARDS = 60;
export const MAX_STRINGS = 100;
export const MAX_NOTE_LENGTH = 280;
export const MAX_LABEL_LENGTH = 40;
/** How much of a note's text the trail shows as its name. */
export const TRAIL_NOTE_LENGTH = 30;

export type CardKind = keyof typeof CARD_SIZES;

export const STRING_KINDS = ['conflict', 'supports', 'question'] as const;
export type StringKind = (typeof STRING_KINDS)[number];

export interface Position {
  x: number;
  y: number;
}

/** A suspect or an exhibit on the board. Only its id is kept: the words come from the case data. */
export interface CaseCard extends Position {
  key: string;
  kind: 'suspect' | 'evidence';
  refId: number;
}

/** A yellow paper note with the player's own words. */
export interface NoteCard extends Position {
  key: string;
  kind: 'note';
  text: string;
}

export type BoardCard = CaseCard | NoteCard;

/** A string between two cards. It has no direction: there is at most one per pair of cards. */
export interface BoardString {
  from: string;
  to: string;
  kind: StringKind;
  label: string;
}

export interface BoardState {
  version: typeof BOARD_VERSION;
  cards: BoardCard[];
  strings: BoardString[];
}

/** What can be dragged out of the tray. */
export type TrayItem = { kind: 'suspect' | 'evidence'; refId: number } | { kind: 'note' };

/** The only facts about the case the board is allowed to show. */
export interface BoardSuspect {
  id: number;
  name: string;
}

export interface BoardEvidence {
  id: number;
  code: string;
  name: string;
}

/** The ids that exist in the case right now. */
export interface KnownIds {
  suspectIds: ReadonlySet<number>;
  evidenceIds: ReadonlySet<number>;
}

/** One sentence of "My trail". `id` is the id of its string. */
export interface TrailEntry {
  id: string;
  text: string;
}

export function emptyBoard(): BoardState {
  return { version: BOARD_VERSION, cards: [], strings: [] };
}

/** The key of a suspect or evidence card, e.g. "suspect:3". */
export function cardKey(kind: 'suspect' | 'evidence', refId: number): string {
  return `${kind}:${refId}`;
}

/** The id of the string between two cards: the same whichever end is named first. */
export function stringId(a: string, b: string): string {
  return [a, b].sort().join('|');
}

/** Keeps a card of this kind fully inside the board. A value that is not a number becomes 0. */
export function clamp(kind: CardKind, x: number, y: number): Position {
  const size = CARD_SIZES[kind];
  const within = (value: number, max: number) =>
    Number.isFinite(value) ? Math.min(Math.max(Math.round(value), 0), max) : 0;
  return { x: within(x, BOARD_WIDTH - size.width), y: within(y, BOARD_HEIGHT - size.height) };
}

/** Cuts a text to `max` characters, without leaving half of an emoji at the end. */
function cap(text: string, max: number): string {
  const cut = text.slice(0, max);
  const last = cut.charCodeAt(cut.length - 1);
  // 0xd800 to 0xdbff is the first half of a two-part character
  return last >= 0xd800 && last <= 0xdbff ? cut.slice(0, -1) : cut;
}

/** "note:1", "note:2"...: one more than the highest number on the board. */
function nextNoteKey(cards: BoardCard[]): string {
  const numbers = cards
    .filter((card) => card.kind === 'note')
    .map((card) => Number(card.key.split(':')[1]));
  return `note:${Math.max(0, ...numbers) + 1}`;
}

/** Puts an item from the tray on the board. A suspect or an exhibit can be there only once. */
export function add(board: BoardState, item: TrayItem, x: number, y: number): BoardState {
  if (board.cards.length >= MAX_CARDS) {
    return board;
  }
  const position = clamp(item.kind, x, y);
  let card: BoardCard;
  if (item.kind === 'note') {
    card = { key: nextNoteKey(board.cards), kind: 'note', text: '', ...position };
  } else {
    const key = cardKey(item.kind, item.refId);
    if (board.cards.some((c) => c.key === key)) {
      return board;
    }
    card = { key, kind: item.kind, refId: item.refId, ...position };
  }
  return { ...board, cards: [...board.cards, card] };
}

export function move(board: BoardState, key: string, x: number, y: number): BoardState {
  if (!board.cards.some((card) => card.key === key)) {
    return board;
  }
  const cards = board.cards.map((card) =>
    card.key === key ? { ...card, ...clamp(card.kind, x, y) } : card,
  );
  return { ...board, cards };
}

/** Takes a card off the board, together with every string tied to it. */
export function remove(board: BoardState, key: string): BoardState {
  if (!board.cards.some((card) => card.key === key)) {
    return board;
  }
  return {
    ...board,
    cards: board.cards.filter((card) => card.key !== key),
    strings: board.strings.filter((s) => s.from !== key && s.to !== key),
  };
}

/** Writes on a note. Other cards have no text of their own. */
export function setText(board: BoardState, key: string, text: string): BoardState {
  if (!board.cards.some((card) => card.key === key && card.kind === 'note')) {
    return board;
  }
  const cards = board.cards.map((card) =>
    card.key === key && card.kind === 'note' ? { ...card, text: cap(text, MAX_NOTE_LENGTH) } : card,
  );
  return { ...board, cards };
}

/** Ties a new string between two cards of the board. A new string is a "question". */
export function connect(board: BoardState, from: string, to: string): BoardState {
  const onBoard = (key: string) => board.cards.some((card) => card.key === key);
  const id = stringId(from, to);
  if (
    from === to ||
    !onBoard(from) ||
    !onBoard(to) ||
    board.strings.length >= MAX_STRINGS ||
    board.strings.some((s) => stringId(s.from, s.to) === id)
  ) {
    return board;
  }
  return { ...board, strings: [...board.strings, { from, to, kind: 'question', label: '' }] };
}

/** Deletes one string. The two cards stay. */
export function disconnect(board: BoardState, id: string): BoardState {
  const strings = board.strings.filter((s) => stringId(s.from, s.to) !== id);
  return strings.length === board.strings.length ? board : { ...board, strings };
}

function changeString(board: BoardState, id: string, change: Partial<BoardString>): BoardState {
  if (!board.strings.some((s) => stringId(s.from, s.to) === id)) {
    return board;
  }
  const strings = board.strings.map((s) =>
    stringId(s.from, s.to) === id ? { ...s, ...change } : s,
  );
  return { ...board, strings };
}

export function setKind(board: BoardState, id: string, kind: StringKind): BoardState {
  return changeString(board, id, { kind });
}

export function setLabel(board: BoardState, id: string, label: string): BoardState {
  return changeString(board, id, { label: cap(label, MAX_LABEL_LENGTH) });
}

/** What a card is called in a sentence: the suspect's name, the exhibit code, or the start of a note. */
function nameOf(
  card: BoardCard,
  suspects: BoardSuspect[],
  evidence: BoardEvidence[],
): string | null {
  if (card.kind === 'note') {
    const text = card.text.replace(/\s+/g, ' ').trim();
    return text === '' ? 'Blank note' : cap(text, TRAIL_NOTE_LENGTH).trim();
  }
  if (card.kind === 'suspect') {
    return suspects.find((s) => s.id === card.refId)?.name ?? null;
  }
  return evidence.find((e) => e.id === card.refId)?.code ?? null;
}

/** "My trail": each string read as a sentence, e.g. "Felix – conflict – E07". */
export function trail(
  board: BoardState,
  suspects: BoardSuspect[],
  evidence: BoardEvidence[],
): TrailEntry[] {
  const names = new Map(board.cards.map((card) => [card.key, nameOf(card, suspects, evidence)]));
  return board.strings.flatMap((s) => {
    const from = names.get(s.from);
    const to = names.get(s.to);
    if (!from || !to) {
      return [];
    }
    const label = s.label.trim();
    const text = `${from} – ${s.kind} – ${to}${label === '' ? '' : ` (${label})`}`;
    return [{ id: stringId(s.from, s.to), text }];
  });
}

// ---------- Places on the board ----------

/** The middle of a card: where its strings are tied. */
export function centre(card: BoardCard): Position {
  const size = CARD_SIZES[card.kind];
  return { x: card.x + size.width / 2, y: card.y + size.height / 2 };
}

/** The card under a point of the board, or null. Later cards are drawn on top, so they win. */
export function cardAt(board: BoardState, x: number, y: number): BoardCard | null {
  const holds = (card: BoardCard) => {
    const size = CARD_SIZES[card.kind];
    return x >= card.x && x <= card.x + size.width && y >= card.y && y <= card.y + size.height;
  };
  return [...board.cards].reverse().find(holds) ?? null;
}

/**
 * A place for a card put on the board with the keyboard: a cascade, each place a bit lower and
 * further right than the one before, and a new cascade after 14. A place is taken when a card
 * already sits (almost) exactly there. There are 112 places for at most 60 cards, and one card can
 * take only one of them, so a free one is always found.
 */
export function freeSpot(board: BoardState): Position {
  for (let cascade = 0; cascade < 8; cascade++) {
    for (let step = 0; step < 14; step++) {
      const x = 24 + cascade * 48 + step * 32;
      const y = 24 + step * 32;
      if (!board.cards.some((c) => Math.abs(c.x - x) < 16 && Math.abs(c.y - y) < 16)) {
        return { x, y };
      }
    }
  }
  return { x: 24, y: 24 };
}

/** A string ready to be drawn: its two ends in board pixels. */
export interface DrawnString {
  id: string;
  kind: StringKind;
  label: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** The strings that can be drawn: a string with an end that is not on the board is left out. */
export function drawnStrings(cards: BoardCard[], strings: BoardString[]): DrawnString[] {
  return strings.flatMap((s) => {
    const from = cards.find((card) => card.key === s.from);
    const to = cards.find((card) => card.key === s.to);
    if (!from || !to) {
      return [];
    }
    const a = centre(from);
    const b = centre(to);
    const id = stringId(s.from, s.to);
    return [{ id, kind: s.kind, label: s.label, x1: a.x, y1: a.y, x2: b.x, y2: b.y }];
  });
}

// ---------- Reading a saved board ----------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** One saved card, checked field by field, or null when it cannot be used. */
function toCard(value: unknown, known: KnownIds): BoardCard | null {
  if (!isRecord(value)) {
    return null;
  }
  const { kind, key, refId, text, x, y } = value;
  if (kind !== 'suspect' && kind !== 'evidence' && kind !== 'note') {
    return null;
  }
  const position = clamp(kind, typeof x === 'number' ? x : 0, typeof y === 'number' ? y : 0);
  if (kind === 'note') {
    if (typeof key !== 'string' || !/^note:\d{1,9}$/.test(key)) {
      return null;
    }
    return {
      key,
      kind,
      text: typeof text === 'string' ? cap(text, MAX_NOTE_LENGTH) : '',
      ...position,
    };
  }
  const ids = kind === 'suspect' ? known.suspectIds : known.evidenceIds;
  if (typeof refId !== 'number' || !ids.has(refId)) {
    return null;
  }
  // The key is rebuilt, never trusted
  return { key: cardKey(kind, refId), kind, refId, ...position };
}

/**
 * Turns the stored text into a clean board. What is saved is not trusted: the case may have been
 * edited since, or the text changed by hand. Bad JSON or another version gives an empty board; a card
 * whose suspect or exhibit no longer exists is dropped, and so are the strings tied to it.
 */
export function parse(raw: string | null, known: KnownIds): BoardState {
  if (raw === null) {
    return emptyBoard();
  }
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return emptyBoard();
  }
  if (!isRecord(value) || value['version'] !== BOARD_VERSION) {
    return emptyBoard();
  }

  let board = emptyBoard();
  for (const item of Array.isArray(value['cards']) ? value['cards'] : []) {
    const card = toCard(item, known);
    if (
      card !== null &&
      board.cards.length < MAX_CARDS &&
      !board.cards.some((c) => c.key === card.key)
    ) {
      board = { ...board, cards: [...board.cards, card] };
    }
  }

  // Strings go through the same functions as the player's actions, so the same rules apply
  for (const item of Array.isArray(value['strings']) ? value['strings'] : []) {
    if (!isRecord(item)) {
      continue;
    }
    const { from, to, kind, label } = item;
    if (typeof from !== 'string' || typeof to !== 'string') {
      continue;
    }
    const next = connect(board, from, to);
    if (next === board) {
      continue;
    }
    const id = stringId(from, to);
    const knownKind = STRING_KINDS.find((k) => k === kind) ?? 'question';
    board = setLabel(setKind(next, id, knownKind), id, typeof label === 'string' ? label : '');
  }
  return board;
}
