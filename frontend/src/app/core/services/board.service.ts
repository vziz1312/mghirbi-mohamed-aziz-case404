import { Injectable, computed, signal } from '@angular/core';
import {
  BOARD_VERSION,
  BoardData,
  BoardLink,
  ConnectResult,
  KnownIds,
  MAX_LINKS,
  MAX_PINS,
  Pin,
  PinRef,
  PinResult,
  capNote,
  linkKey,
  refKey,
} from '../models/board.model';
import { clampPos, isCoord, nextFreeSlot } from '../utils/board-layout';
import { boardKey, readBoard, writeBoard } from '../utils/board-storage';

/**
 * The private case board of the player on the case they are investigating: pins, connections between
 * two pins, and a note per pin. State is in signals; every change is saved to localStorage right away
 * under case404.board.<username>.<caseId> and is never sent to the API.
 *
 * The page calls open() once the suspects AND the evidence are loaded (so a failed load can never wipe
 * a saved board) and close() when it is destroyed. This service is a singleton, so open() always
 * starts from nothing: a board can never leak from one user or one case to the next.
 * If the browser refuses to save (blocked, full), the board keeps working in memory and `canSave` is false.
 */
@Injectable({ providedIn: 'root' })
export class BoardService {
  private readonly _pins = signal<Pin[]>([]);
  private readonly _links = signal<BoardLink[]>([]);
  private readonly _open = signal(false);
  private readonly _canSave = signal(true);

  /** Where this board is saved, and which items exist in the case. Null/empty while closed. */
  private key: string | null = null;
  private known: KnownIds = { statementIds: new Set(), evidenceIds: new Set() };

  readonly pins = this._pins.asReadonly();
  readonly links = this._links.asReadonly();
  /** A board is open for a user and a case. */
  readonly isOpen = this._open.asReadonly();
  /** False when the browser refused to read or save: the page tells the player this board will be lost. */
  readonly canSave = this._canSave.asReadonly();

  /** Ids of the pinned sentences / evidence, for the Pin buttons (aria-pressed). */
  readonly pinnedStatementIds = computed<ReadonlySet<number>>(
    () => new Set(this._pins().filter((p) => p.kind === 'statement').map((p) => p.id)),
  );
  readonly pinnedEvidenceIds = computed<ReadonlySet<number>>(
    () => new Set(this._pins().filter((p) => p.kind === 'evidence').map((p) => p.id)),
  );

  /** Opens the saved board of this user on this case, cleaned against what exists in the case now. Writes nothing. */
  open(username: string, caseId: number, known: KnownIds): void {
    this.key = boardKey(username, caseId);
    this.known = known;
    const { data, storageWorks } = readBoard(this.key, known);
    this._pins.set(data.pins);
    this._links.set(data.links);
    this._canSave.set(storageWorks);
    this._open.set(true);
  }

  /** Forgets everything in memory. What is saved in the browser stays there. */
  close(): void {
    this.key = null;
    this.known = { statementIds: new Set(), evidenceIds: new Set() };
    this._pins.set([]);
    this._links.set([]);
    this._canSave.set(true);
    this._open.set(false);
  }

  isPinned(ref: PinRef): boolean {
    return this._pins().some((p) => refKey(p) === refKey(ref));
  }

  pin(ref: PinRef): PinResult {
    if (!this._open()) {
      return 'board-closed';
    }
    if (this.isPinned(ref)) {
      return 'already-pinned';
    }
    const exists = ref.kind === 'statement' ? this.known.statementIds.has(ref.id) : this.known.evidenceIds.has(ref.id);
    if (!exists) {
      return 'unknown-item';
    }
    if (this._pins().length >= MAX_PINS) {
      return 'limit-reached';
    }
    // A new note goes on the first free place of the grid, never on top of another one
    const slot = nextFreeSlot(this._pins());
    this._pins.update((pins) => [...pins, { kind: ref.kind, id: ref.id, note: '', ...slot }]);
    this.save();
    return 'pinned';
  }

  /** Removes the pin AND every connection that ends on it. Returns false when it was not pinned. */
  unpin(ref: PinRef): boolean {
    if (!this._open() || !this.isPinned(ref)) {
      return false;
    }
    this._pins.update((pins) => pins.filter((p) => refKey(p) !== refKey(ref)));
    this._links.update((links) => links.filter((l) => refKey(l.a) !== refKey(ref) && refKey(l.b) !== refKey(ref)));
    this.save();
    return true;
  }

  /** The Pin button: pins when not pinned, unpins when pinned. */
  toggle(ref: PinRef): 'unpinned' | PinResult {
    return this.isPinned(ref) ? (this.unpin(ref) ? 'unpinned' : 'board-closed') : this.pin(ref);
  }

  /** Draws a line between two pinned items. Both must be pinned, different, and not already connected. */
  connect(from: PinRef, to: PinRef): ConnectResult {
    if (!this._open()) {
      return 'board-closed';
    }
    if (refKey(from) === refKey(to)) {
      return 'same-pin';
    }
    if (!this.isPinned(from) || !this.isPinned(to)) {
      return 'not-pinned';
    }
    const key = linkKey(from, to);
    if (this._links().some((l) => linkKey(l.a, l.b) === key)) {
      return 'already-connected';
    }
    if (this._links().length >= MAX_LINKS) {
      return 'limit-reached';
    }
    this._links.update((links) => [...links, { a: { kind: from.kind, id: from.id }, b: { kind: to.kind, id: to.id } }]);
    this.save();
    return 'connected';
  }

  /** Removes one connection (either order). Returns false when there was none. */
  disconnect(a: PinRef, b: PinRef): boolean {
    const key = linkKey(a, b);
    if (!this._open() || !this._links().some((l) => linkKey(l.a, l.b) === key)) {
      return false;
    }
    this._links.update((links) => links.filter((l) => linkKey(l.a, l.b) !== key));
    this.save();
    return true;
  }

  /** Sets the note of a pinned item, cut to the cap. Plain text only: it is never treated as HTML. */
  setNote(ref: PinRef, note: string): boolean {
    if (!this._open() || !this.isPinned(ref)) {
      return false;
    }
    const capped = capNote(note);
    this._pins.update((pins) => pins.map((p) => (refKey(p) === refKey(ref) ? { ...p, note: capped } : p)));
    this.save();
    return true;
  }

  /**
   * Puts a pinned note at a position (0 to 100, see Pin.x). The numbers are clamped inside the board and
   * rounded to one decimal. Returns false when the board is closed, the item is not pinned, or a number is
   * not real (NaN, Infinity). Nothing is saved when the note is already there.
   */
  move(ref: PinRef, x: number, y: number): boolean {
    if (!this._open() || !this.isPinned(ref) || !isCoord(x) || !isCoord(y)) {
      return false;
    }
    const next = { x: clampPos(x), y: clampPos(y) };
    const current = this._pins().find((p) => refKey(p) === refKey(ref));
    if (current !== undefined && current.x === next.x && current.y === next.y) {
      return true;
    }
    this._pins.update((pins) => pins.map((p) => (refKey(p) === refKey(ref) ? { ...p, ...next } : p)));
    this.save();
    return true;
  }

  /** Saves after every change. A refusal is not an error: the board stays in memory and canSave says so. */
  private save(): void {
    if (this.key === null) {
      return;
    }
    const data: BoardData = { version: BOARD_VERSION, pins: this._pins(), links: this._links() };
    this._canSave.set(writeBoard(this.key, data));
  }
}
