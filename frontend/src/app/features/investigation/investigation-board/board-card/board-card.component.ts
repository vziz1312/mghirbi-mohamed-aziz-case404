import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { BoardCard, CARD_SIZES, MAX_NOTE_LENGTH, Position } from '../board-state';

/** How far one press of an arrow key moves a card, in board pixels. */
export const KEY_STEP = 10;

const ARROWS: Record<string, Position> = {
  ArrowLeft: { x: -KEY_STEP, y: 0 },
  ArrowRight: { x: KEY_STEP, y: 0 },
  ArrowUp: { x: 0, y: -KEY_STEP },
  ArrowDown: { x: 0, y: KEY_STEP },
};

/**
 * Reusable: one card on the Investigation board (a suspect, an exhibit or a yellow note).
 * It only displays and emits: the dialog moves it, removes it, ties strings and keeps the note's text.
 * Its position and size are set on the host element from the board data.
 */
@Component({
  selector: 'app-board-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './board-card.component.html',
  styleUrl: './board-card.component.scss',
  host: {
    role: 'group',
    tabindex: '0',
    'aria-describedby': 'board-keys-help',
    '[attr.aria-label]': 'label()',
    '[attr.data-card-key]': 'card().key',
    '[class]': "'kind-' + card().kind",
    '[class.selected]': 'selected()',
    '[class.linking]': 'linking()',
    '[style.left.px]': 'card().x',
    '[style.top.px]': 'card().y',
    '[style.width.px]': 'size().width',
    '[style.height.px]': 'size().height',
    '(pointerdown)': 'onPointerDown($event)',
    '(focusin)': 'picked.emit()',
    '(keydown)': 'onKey($event)',
  },
})
export class BoardCardComponent {
  readonly card = input.required<BoardCard>();
  /** The suspect's name or the exhibit's name. Empty for a note. */
  readonly title = input('');
  /** The exhibit code, e.g. "E07". Empty for the other cards. */
  readonly code = input('');
  readonly selected = input(false);
  /** A string was started from this card with the keyboard. */
  readonly linking = input(false);

  /** A pointer went down on a part of the card that can be dragged. */
  readonly grabbed = output<PointerEvent>();
  /** A pointer went down on the edge handle: a string is being dragged out. */
  readonly stringGrabbed = output<PointerEvent>();
  /** The card was clicked or got the focus. */
  readonly picked = output<void>();
  /** The x button, or the Delete key. */
  readonly removed = output<void>();
  /** The player typed on a note. */
  readonly textChanged = output<string>();
  /** An arrow key: move by this much. */
  readonly nudged = output<Position>();
  /** The C key: start a string here. */
  readonly stringStarted = output<void>();
  /** The Enter key: this card is the end of the string. */
  readonly confirmed = output<void>();

  protected readonly maxLength = MAX_NOTE_LENGTH;

  protected readonly size = computed(() => CARD_SIZES[this.card().kind]);

  protected readonly noteText = computed(() => {
    const card = this.card();
    return card.kind === 'note' ? card.text : '';
  });

  protected readonly label = computed(() => {
    switch (this.card().kind) {
      case 'suspect':
        return `Suspect: ${this.title()}`;
      case 'evidence':
        return `Evidence ${this.code()}: ${this.title()}`;
      default:
        return 'Note';
    }
  });

  protected onPointerDown(event: PointerEvent): void {
    this.picked.emit();
    const target = event.target as HTMLElement;
    if (target.closest('.handle') !== null) {
      this.stringGrabbed.emit(event);
    } else if (target.closest('textarea, button') === null) {
      // inside the text field or on the x button, the pointer does its usual job: no drag
      this.grabbed.emit(event);
    }
  }

  protected onKey(event: KeyboardEvent): void {
    // In a note's text field every key types: Delete, the arrows and C never act on the card.
    // Ctrl+C and the like stay with the browser.
    if (event.target instanceof HTMLTextAreaElement || event.ctrlKey || event.metaKey) {
      return;
    }
    if (event.key === 'Delete') {
      event.preventDefault();
      this.removed.emit();
      return;
    }
    // the other keys act only when the card itself has the focus, not its x button
    if (event.target !== event.currentTarget) {
      return;
    }
    const step = ARROWS[event.key];
    if (step) {
      this.nudged.emit(step);
    } else if (event.key === 'c' || event.key === 'C') {
      this.stringStarted.emit();
    } else if (event.key === 'Enter') {
      this.confirmed.emit();
    } else {
      return;
    }
    // the arrows must not scroll the board as well
    event.preventDefault();
  }

  protected onInput(event: Event): void {
    this.textChanged.emit((event.target as HTMLTextAreaElement).value);
  }
}
