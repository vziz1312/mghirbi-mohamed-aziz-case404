import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { PinRef } from '../../../core/models/board.model';
import { BIG_STEP, STEP, clampPos } from '../../../core/utils/board-layout';
import { edgeMessage, moveMessage } from '../../../core/utils/board-messages';
import { PinView } from '../../../core/utils/board-views';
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

/**
 * Reusable: the wall. It draws the pinned items as notes on a board and lets the player move them with
 * the pointer (mouse, touch, pen) or the keyboard. It owns no data: it gets the pins and emits what the
 * player asked for (`moved`) and one sentence for the live region (`message`); the page saves and says it.
 *
 * Dragging: while the pointer moves, the note follows through a local signal and NOTHING is emitted.
 * `moved` is emitted once, on pointerup, so one drag is one save. A pointercancel, a lost capture or
 * Escape puts the note back where it was and emits nothing. A press that moves less than 4 px is a click
 * and selects the note.
 * Keyboard: Arrow = 2% and Shift+Arrow = 10% (see board-note for when a key counts).
 * The board is at least 44rem wide inside a scrolling viewport, so a phone scrolls sideways.
 */
@Component({
  selector: 'app-board-surface',
  imports: [BoardNoteComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './board-surface.component.html',
  styleUrl: './board-surface.component.scss',
})
export class BoardSurfaceComponent {
  private readonly wall = viewChild.required<ElementRef<HTMLElement>>('wall');

  readonly pins = input.required<PinView[]>();

  /** The player moved a note. Emitted once per drag (on drop) and once per key press. */
  readonly moved = output<{ ref: PinRef; x: number; y: number }>();
  /** A sentence for the live region of the board. */
  readonly message = output<string>();

  protected readonly hintId = 'board-wall-hint';

  private readonly selectedKey = signal<string | null>(null);
  /** The note being dragged and where it is now. Null when nothing is dragged (or before the 4 px). */
  private readonly live = signal<{ key: string; x: number; y: number } | null>(null);
  private drag: DragState | null = null;

  /** Each pin with the place to draw it at: its saved place, or the live place while it is dragged. */
  protected readonly notes = computed(() => {
    const live = this.live();
    const selected = this.selectedKey();
    return this.pins().map((pin) => {
      const dragging = live !== null && live.key === pin.key;
      return { pin, x: dragging ? live.x : pin.x, y: dragging ? live.y : pin.y, dragging, selected: selected === pin.key };
    });
  });

  constructor() {
    // A note that is unpinned elsewhere on the page cannot stay selected (or be dragged)
    effect(() => {
      const keys = new Set(this.pins().map((p) => p.key));
      untracked(() => {
        const selected = this.selectedKey();
        if (selected !== null && !keys.has(selected)) {
          this.selectedKey.set(null);
        }
        if (this.drag !== null && !keys.has(this.drag.key)) {
          this.endDrag();
        }
      });
    });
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

  protected toggleSelect(key: string): void {
    this.selectedKey.update((current) => (current === key ? null : key));
  }

  /** Escape: puts a dragged note back, or else unselects. */
  protected escape(): void {
    if (this.drag !== null) {
      this.endDrag();
    } else {
      this.selectedKey.set(null);
    }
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
      this.toggleSelect(pin.key);   // a click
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
