import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import { PinRef } from '../../../core/models/board.model';
import { BIG_STEP, STEP, clampPos } from '../../../core/utils/board-layout';
import {
  connectCancelledMessage,
  connectMessage,
  connectPromptMessage,
  edgeMessage,
  moveMessage,
} from '../../../core/utils/board-messages';
import { Point, Size, pinHead, stringPath } from '../../../core/utils/board-strings';
import { LinkView, PinView } from '../../../core/utils/board-views';
import { BoardNoteComponent, Nudge } from '../board-note/board-note.component';

/** A pointer must travel this many pixels before a press becomes a drag. Less than that is a click. */
const DRAG_THRESHOLD = 4;

/** One drag in progress: where it started, and how far a note can travel on this board (in pixels). */
interface DragState {
  key: string;
  element: HTMLElement;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  fromX: number;
  fromY: number;
  freeWidth: number;
  freeHeight: number;
  moved: boolean;
}

/** A string, ready to draw: the key of its link, the keys of its two notes and its path. */
interface DrawnString {
  key: string;
  a: string;
  b: string;
  d: string;
}

/**
 * Reusable: the wall. It draws the pinned items as notes on a board, ties a red string between every two
 * connected notes, and lets the player move notes, select them, connect them and cut strings, with the
 * pointer (mouse, touch, pen) or the keyboard. It owns no data: it gets the pins and the links and emits
 * what the player asked for; the page saves and answers through the same inputs and the live region.
 *
 * Dragging: while the pointer moves, the note follows through a local signal and NOTHING is emitted.
 * `moved` is emitted once, on pointerup, so one drag is one save. A pointercancel, a lost capture or
 * Escape puts the note back and emits nothing. A press that moves less than 4 px is a click.
 *
 * Strings: the board and a note are measured in pixels by a ResizeObserver (into signals). The strings of
 * ALL the links are computed from the saved places (`baseStrings`), so a link made in the List view shows
 * too. While a note is dragged only the strings that touch it are drawn again (`strings`): the others
 * keep their path. The strings are decoration (aria-hidden); the same links are in the panel and in the
 * List view, as real buttons.
 *
 * Keyboard: Arrow = 2% and Shift+Arrow = 10%. Enter or Space selects a note and moves the focus to its
 * actions below the board (Connect to…, Unpin, Cut string to …); Escape in there goes back to the note.
 * A click selects too, and leaves the focus where it is. After "Connect to…", Enter or a click on
 * another note ties the string, and Escape gives up.
 */
@Component({
  selector: 'app-board-surface',
  imports: [BoardNoteComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './board-surface.component.html',
  styleUrl: './board-surface.component.scss',
})
export class BoardSurfaceComponent {
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly wall = viewChild.required<ElementRef<HTMLElement>>('wall');
  private readonly viewport = viewChild.required<ElementRef<HTMLElement>>('viewport');
  private readonly connectButton = viewChild<ElementRef<HTMLElement>>('connectButton');
  private readonly noteElements = viewChildren(BoardNoteComponent, { read: ElementRef });

  readonly pins = input.required<PinView[]>();
  readonly links = input.required<LinkView[]>();

  /** The player moved a note. Emitted once per drag (on drop) and once per key press. */
  readonly moved = output<{ ref: PinRef; x: number; y: number }>();
  /** A sentence for the live region of the board. */
  readonly message = output<string>();
  /** The player chose two notes to tie together (the page answers through `links` and the live region). */
  readonly connectRequested = output<{ from: PinRef; to: PinRef }>();
  /** The player cut a string. */
  readonly disconnected = output<{ a: PinRef; b: PinRef }>();
  /** The player pressed Unpin on the selected note. */
  readonly unpinned = output<PinRef>();

  protected readonly hintId = 'board-wall-hint';

  /** Counts the strings drawn, so a test (and the performance note in the README) can see what a drag costs. */
  readonly stats = { pathsComputed: 0 };

  private readonly selectedKey = signal<string | null>(null);
  /** The note whose "Connect to…" was pressed: the string will start there. */
  private readonly connectFrom = signal<string | null>(null);
  /** The string the player clicked. */
  private readonly chosenString = signal<string | null>(null);
  private readonly hoveringNote = signal<string | null>(null);
  private readonly focusedNote = signal<string | null>(null);
  private readonly hoveredString = signal<string | null>(null);
  /** The note being dragged and where it is now. Null when nothing is dragged (or before the 4 px). */
  private readonly live = signal<{ key: string; x: number; y: number } | null>(null);
  private drag: DragState | null = null;

  private readonly boardSize = signal<Size>({ width: 0, height: 0 });
  private readonly noteSize = signal<Size>({ width: 0, height: 0 });

  // ---------- what is highlighted ----------

  /** The strings to thicken: the hovered one, the clicked one, and every string of the hovered or focused note. */
  private readonly litStrings = computed<ReadonlySet<string>>(() => {
    const hoveredString = this.hoveredString();
    const chosen = this.chosenString();
    const note = this.hoveringNote() ?? this.focusedNote();
    const lit = new Set<string>();
    for (const link of this.links()) {
      if (link.key === hoveredString || link.key === chosen || (note !== null && (link.a.key === note || link.b.key === note))) {
        lit.add(link.key);
      }
    }
    return lit;
  });

  /** Both ends of every highlighted string. */
  private readonly litNotes = computed<ReadonlySet<string>>(() => {
    const lit = this.litStrings();
    const keys = new Set<string>();
    for (const link of this.links()) {
      if (lit.has(link.key)) {
        keys.add(link.a.key);
        keys.add(link.b.key);
      }
    }
    return keys;
  });

  // ---------- what is drawn ----------

  /** Each pin with the place to draw it at: its saved place, or the live place while it is dragged. */
  protected readonly notes = computed(() => {
    const live = this.live();
    const selected = this.selectedKey();
    const lit = this.litNotes();
    return this.pins().map((pin) => {
      const dragging = live !== null && live.key === pin.key;
      return {
        pin,
        x: dragging ? live.x : pin.x,
        y: dragging ? live.y : pin.y,
        dragging,
        selected: selected === pin.key,
        lit: lit.has(pin.key),
      };
    });
  });

  /** Where each pin head is, from the SAVED places. Null until the board and a note have been measured. */
  private readonly heads = computed<ReadonlyMap<string, Point> | null>(() => {
    const board = this.boardSize();
    const note = this.noteSize();
    if (board.width <= 0 || note.width <= 0) {
      return null;
    }
    return new Map(this.pins().map((pin) => [pin.key, pinHead(pin, board, note)]));
  });

  /** The path of every link, from the saved places. It does not read the drag, so a drag never recomputes it. */
  private readonly baseStrings = computed<DrawnString[]>(() => {
    const heads = this.heads();
    if (heads === null) {
      return [];
    }
    const drawn: DrawnString[] = [];
    for (const link of this.links()) {
      const a = heads.get(link.a.key);
      const b = heads.get(link.b.key);
      if (a !== undefined && b !== undefined) {
        drawn.push({ key: link.key, a: link.a.key, b: link.b.key, d: this.draw(a, b) });
      }
    }
    return drawn;
  });

  /** What the SVG draws: the base strings, with the ones that touch the dragged note drawn again at its live place. */
  protected readonly strings = computed(() => {
    const base = this.baseStrings();
    const live = this.live();
    const lit = this.litStrings();
    const heads = this.heads();
    const liveHead = live !== null && heads !== null ? pinHead(live, this.boardSize(), this.noteSize()) : null;
    return base.map((s) => {
      let d = s.d;
      if (live !== null && liveHead !== null && heads !== null && (s.a === live.key || s.b === live.key)) {
        const a = s.a === live.key ? liveHead : heads.get(s.a);
        const b = s.b === live.key ? liveHead : heads.get(s.b);
        d = a !== undefined && b !== undefined ? this.draw(a, b) : s.d;
      }
      return { key: s.key, d, lit: lit.has(s.key) };
    });
  });

  protected readonly viewBox = computed(() => `0 0 ${this.boardSize().width} ${this.boardSize().height}`);

  // ---------- the panel ----------

  protected readonly selectedPin = computed(() => this.pins().find((p) => p.key === this.selectedKey()) ?? null);
  protected readonly connecting = computed(() => this.connectFrom() !== null);
  protected readonly chosenLink = computed(() => this.links().find((l) => l.key === this.chosenString()) ?? null);

  /** The strings tied to the selected note, with the note at the other end. */
  protected readonly selectedStrings = computed(() => {
    const selected = this.selectedKey();
    if (selected === null) {
      return [];
    }
    return this.links()
      .filter((l) => l.a.key === selected || l.b.key === selected)
      .map((link) => ({ link, other: link.a.key === selected ? link.b : link.a }));
  });

  constructor() {
    // Anything the player had chosen that no longer exists (unpinned or cut elsewhere on the page) is forgotten
    effect(() => {
      const pinKeys = new Set(this.pins().map((p) => p.key));
      const linkKeys = new Set(this.links().map((l) => l.key));
      untracked(() => {
        const selected = this.selectedKey();
        if (selected !== null && !pinKeys.has(selected)) {
          this.selectedKey.set(null);
        }
        const from = this.connectFrom();
        if (from !== null && !pinKeys.has(from)) {
          this.connectFrom.set(null);
        }
        const chosen = this.chosenString();
        if (chosen !== null && !linkKeys.has(chosen)) {
          this.chosenString.set(null);
        }
        for (const hovered of [this.hoveringNote, this.focusedNote]) {
          const key = hovered();
          if (key !== null && !pinKeys.has(key)) {
            hovered.set(null);
          }
        }
        if (this.drag !== null && !pinKeys.has(this.drag.key)) {
          this.endDrag();
        }
        // The size of a note is only known once there is a note on the wall
        if (this.noteSize().width <= 0 && pinKeys.size > 0) {
          afterNextRender(() => this.measure(), { injector: this.injector });
        }
      });
    });

    // Measure the board and a note, and again every time the wall changes size (the window, the font size)
    afterNextRender(() => {
      this.measure();
      if (typeof ResizeObserver !== 'undefined') {
        const observer = new ResizeObserver(() => this.measure());
        observer.observe(this.wall().nativeElement);
        this.destroyRef.onDestroy(() => observer.disconnect());
      }
    });
  }

  /** Reads the size of the wall and of the first note, in pixels. Notes all have the same size. */
  private measure(): void {
    const board = this.wall().nativeElement.getBoundingClientRect();
    const first = this.noteElements()[0]?.nativeElement.getBoundingClientRect();
    this.boardSize.update((s) => (s.width === board.width && s.height === board.height ? s : { width: board.width, height: board.height }));
    if (first !== undefined) {
      this.noteSize.update((s) => (s.width === first.width && s.height === first.height ? s : { width: first.width, height: first.height }));
    }
  }

  private draw(a: Point, b: Point): string {
    this.stats.pathsComputed++;
    return stringPath(a, b);
  }

  // ---------- highlight ----------

  protected hoverNote(key: string, over: boolean): void {
    this.hoveringNote.update((current) => (over ? key : current === key ? null : current));
  }

  protected focusNote(key: string, on: boolean): void {
    this.focusedNote.update((current) => (on ? key : current === key ? null : current));
  }

  protected hoverString(key: string | null): void {
    this.hoveredString.set(key);
  }

  /** A click on a string selects it (and lets go of a selected note): the panel then offers Cut. */
  protected chooseString(key: string): void {
    this.chosenString.set(key);
    this.selectedKey.set(null);
    this.connectFrom.set(null);
  }

  // ---------- keyboard ----------

  protected nudge(pin: PinView, nudge: Nudge): void {
    if (this.drag !== null) {
      return;   // a pointer is holding a note: the keys wait
    }
    const step = nudge.big ? BIG_STEP : STEP;
    const x = clampPos(pin.x + nudge.dx * step);
    const y = clampPos(pin.y + nudge.dy * step);
    if (x === pin.x && y === pin.y) {
      const edge = nudge.dx < 0 ? 'left' : nudge.dx > 0 ? 'right' : nudge.dy < 0 ? 'top' : 'bottom';
      this.message.emit(edgeMessage(edge));
      return;
    }
    this.moved.emit({ ref: pin.ref, x, y });
    this.message.emit(moveMessage(pin.label, x, y));
  }

  /**
   * Enter, Space or a click on a note. While a connection is being made it is the second note; otherwise it
   * selects the note (or unselects it). A selection made with the keyboard moves the focus to the actions.
   */
  protected activate(pin: PinView, fromKeyboard: boolean): void {
    const from = this.connectFrom();
    if (from !== null) {
      this.chooseSecond(from, pin);
      return;
    }
    this.chosenString.set(null);
    const wasSelected = this.selectedKey() === pin.key;
    this.selectedKey.set(wasSelected ? null : pin.key);
    if (fromKeyboard && !wasSelected) {
      afterNextRender(() => this.connectButton()?.nativeElement.focus(), { injector: this.injector });
    }
  }

  private chooseSecond(fromKey: string, to: PinView): void {
    if (fromKey === to.key) {
      this.message.emit(connectMessage('same-pin', '', ''));   // "Choose two different pins." and the mode goes on
      return;
    }
    const origin = this.pins().find((p) => p.key === fromKey);
    this.connectFrom.set(null);
    if (origin !== undefined) {
      this.connectRequested.emit({ from: origin.ref, to: to.ref });
    }
  }

  /** Escape: puts a dragged note back, or gives up a connection, or lets go of a string, or unselects. */
  protected escape(): void {
    if (this.drag !== null) {
      this.endDrag();
    } else if (this.connectFrom() !== null) {
      this.connectFrom.set(null);
      this.message.emit(connectCancelledMessage());
    } else if (this.chosenString() !== null) {
      this.chosenString.set(null);
    } else {
      this.selectedKey.set(null);
    }
  }

  /** Escape inside the panel: the same, and the focus goes back to the note it belongs to. */
  protected panelEscape(event: Event): void {
    event.stopPropagation();
    const note = this.selectedKey();
    this.escape();
    this.focusAfterRender(note);
  }

  // ---------- the panel's buttons ----------

  /** "Connect to…" on the selected note. Pressed again it gives up. */
  protected startConnect(): void {
    const selected = this.selectedPin();
    if (selected === null || this.pins().length < 2) {
      return;
    }
    if (this.connectFrom() !== null) {
      this.escape();
    } else {
      this.connectFrom.set(selected.key);
      this.message.emit(connectPromptMessage());
    }
    this.focusAfterRender(selected.key);   // the next stop is the second note: start from the first
  }

  protected unpinSelected(): void {
    const selected = this.selectedPin();
    if (selected !== null) {
      this.unpinned.emit(selected.ref);
      this.focusAfterRender(null);
    }
  }

  protected cut(link: LinkView, keepSelected: boolean): void {
    this.disconnected.emit({ a: link.a.ref, b: link.b.ref });
    this.focusAfterRender(keepSelected ? this.selectedKey() : null);
  }

  /** After the next render the focus goes to a note, or to the wall when `noteKey` is null or gone. */
  private focusAfterRender(noteKey: string | null): void {
    afterNextRender(
      () => {
        const index = noteKey === null ? -1 : this.pins().findIndex((p) => p.key === noteKey);
        (this.noteElements()[index]?.nativeElement ?? this.viewport().nativeElement).focus();
      },
      { injector: this.injector },
    );
  }

  // ---------- pointer ----------

  protected grab(pin: PinView, event: PointerEvent): void {
    // Only the main button of a mouse, only the first finger, and one drag at a time
    if (this.drag !== null || (event.pointerType === 'mouse' && event.button !== 0) || event.isPrimary === false) {
      return;
    }
    const element = event.currentTarget as HTMLElement;
    const board = this.wall().nativeElement.getBoundingClientRect();
    const note = element.getBoundingClientRect();
    try {
      element.setPointerCapture?.(event.pointerId);   // the move and up events keep coming even outside the note
    } catch {
      // some browsers refuse for a pointer that is already gone: the drag simply works without capture
    }
    this.drag = {
      key: pin.key,
      element,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      fromX: pin.x,
      fromY: pin.y,
      freeWidth: board.width - note.width,
      freeHeight: board.height - note.height,
      moved: false,
    };
  }

  protected dragMove(event: PointerEvent): void {
    const drag = this.drag;
    if (drag === null || event.pointerId !== drag.pointerId) {
      return;
    }
    const dx = event.clientX - drag.startClientX;
    const dy = event.clientY - drag.startClientY;
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) {
      return;   // still a click
    }
    drag.moved = true;
    this.live.set({ key: drag.key, ...this.positionAfter(drag, dx, dy) });
  }

  protected drop(pin: PinView, event: PointerEvent): void {
    const drag = this.drag;
    if (drag === null || event.pointerId !== drag.pointerId) {
      return;
    }
    const wasDragged = drag.moved;
    const place = this.positionAfter(drag, event.clientX - drag.startClientX, event.clientY - drag.startClientY);
    this.endDrag();
    if (!wasDragged) {
      this.activate(pin, false);   // a click
    } else if (place.x !== pin.x || place.y !== pin.y) {
      this.moved.emit({ ref: pin.ref, ...place });   // the only emit of a drag
      this.message.emit(moveMessage(pin.label, place.x, place.y));
    }
  }

  /** pointercancel (the browser took the touch for something else) or a capture that was lost: put it back. */
  protected abort(event: PointerEvent): void {
    if (this.drag !== null && event.pointerId === this.drag.pointerId) {
      this.endDrag();
    }
  }

  /** Where the note is after the pointer moved (dx, dy) pixels, kept inside the board. */
  private positionAfter(drag: DragState, dx: number, dy: number): { x: number; y: number } {
    // A board with no free travel (the note is as big as the board) cannot be dragged on that axis
    const x = drag.freeWidth > 0 ? drag.fromX + (dx / drag.freeWidth) * 100 : drag.fromX;
    const y = drag.freeHeight > 0 ? drag.fromY + (dy / drag.freeHeight) * 100 : drag.fromY;
    return { x: clampPos(x), y: clampPos(y) };
  }

  /** Ends the drag without saving anything: the note is drawn at its saved place again. */
  private endDrag(): void {
    const drag = this.drag;
    this.drag = null;
    this.live.set(null);
    if (drag !== null) {
      try {
        drag.element.releasePointerCapture?.(drag.pointerId);
      } catch {
        // already released
      }
    }
  }
}
