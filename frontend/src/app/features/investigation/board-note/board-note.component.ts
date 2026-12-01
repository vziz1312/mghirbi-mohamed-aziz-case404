import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { PinView } from '../../../core/utils/board-views';

/** What an arrow key asks for: one step left or right (dx) or up or down (dy), bigger with Shift. */
export interface Nudge {
  dx: -1 | 0 | 1;
  dy: -1 | 0 | 1;
  big: boolean;
}

const ARROWS: Record<string, { dx: -1 | 0 | 1; dy: -1 | 0 | 1 }> = {
  ArrowLeft: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  ArrowUp: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
};

/**
 * Reusable and presentational: one pinned item as a note on the wall. The host element IS the note: it is
 * focusable (tabindex 0) and announced as a "draggable note". It owns no state and moves nothing itself:
 * it shows where it is told to be (`x` and `y`, 0 to 100) and reports what the player did (keys, pointer),
 * and the board surface decides. Everything it prints is plain text (interpolation, never innerHTML).
 *
 * Keys count only when the note ITSELF has the focus (a control inside it would keep its own keys), and
 * never with Alt, Ctrl or Meta, so browser shortcuts such as Alt+Left (back) still work.
 */
@Component({
  selector: 'app-board-note',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './board-note.component.html',
  styleUrl: './board-note.component.scss',
  host: {
    role: 'button',
    'aria-roledescription': 'draggable note',
    tabindex: '0',
    '[attr.aria-label]': 'accessibleName()',
    '[attr.aria-pressed]': 'selected()',
    '[attr.aria-describedby]': 'describedBy()',
    '[class.statement]': "pin().ref.kind === 'statement'",
    '[class.evidence]': "pin().ref.kind === 'evidence'",
    '[class.selected]': 'selected()',
    '[class.dragging]': 'dragging()',
    '[class.lit]': 'lit()',
    '(pointerenter)': 'hovered.emit(true)',
    '(pointerleave)': 'hovered.emit(false)',
    '(focus)': 'focusChanged.emit(true)',
    '(blur)': 'focusChanged.emit(false)',
    '[style.--x]': 'x()',
    '[style.--y]': 'y()',
    '(keydown)': 'onKey($event)',
    '(pointerdown)': 'grabbed.emit($event)',
    '(pointermove)': 'dragged.emit($event)',
    '(pointerup)': 'dropped.emit($event)',
    '(pointercancel)': 'cancelled.emit($event)',
    '(lostpointercapture)': 'cancelled.emit($event)',
  },
})
export class BoardNoteComponent {
  readonly pin = input.required<PinView>();
  /** Where to draw it, 0 to 100 (the share of the free travel). While dragging this is the live position. */
  readonly x = input.required<number>();
  readonly y = input.required<number>();
  readonly selected = input(false);
  readonly dragging = input(false);
  /** One end of a string that is highlighted (hovered, or a string of the hovered or focused note). */
  readonly lit = input(false);
  /** Id of the paragraph that explains the keys, read after the name of the note. */
  readonly describedBy = input<string | null>(null);

  /** An arrow key, with or without Shift. */
  readonly nudged = output<Nudge>();
  /** Enter or Space: select (or unselect) the note. */
  readonly activated = output<void>();
  /** Escape. */
  readonly escaped = output<void>();
  /** The pointer came over the note (true) or left it (false), and the same for the keyboard focus. */
  readonly hovered = output<boolean>();
  readonly focusChanged = output<boolean>();
  /** Raw pointer events: the surface runs the drag, because it knows the size of the board. */
  readonly grabbed = output<PointerEvent>();
  readonly dragged = output<PointerEvent>();
  readonly dropped = output<PointerEvent>();
  readonly cancelled = output<PointerEvent>();

  /** What a screen reader says: the kind, the words, and the player's own note if there is one. */
  protected readonly accessibleName = computed(() => {
    const pin = this.pin();
    const own = pin.note === '' ? '' : `. Your note: ${pin.note}`;
    return `${pin.kindLabel}: ${pin.label}${own}`;
  });

  protected onKey(event: KeyboardEvent): void {
    if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const arrow = ARROWS[event.key];
    if (arrow !== undefined) {
      event.preventDefault();   // the arrows must not scroll the viewport under the note
      this.nudged.emit({ ...arrow, big: event.shiftKey });
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.activated.emit();
    } else if (event.key === 'Escape') {
      this.escaped.emit();
    }
  }
}
