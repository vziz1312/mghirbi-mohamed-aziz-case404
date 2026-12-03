import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { BoardCard, CARD_SIZES, MAX_NOTE_LENGTH } from '../board-state';

/**
 * Reusable: one card on the Investigation board (a suspect, an exhibit or a yellow note).
 * It only displays and emits: the dialog moves it, removes it and keeps the note's text.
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
    '[attr.aria-label]': 'label()',
    '[attr.data-card-key]': 'card().key',
    '[class]': "'kind-' + card().kind",
    '[class.selected]': 'selected()',
    '[style.left.px]': 'card().x',
    '[style.top.px]': 'card().y',
    '[style.width.px]': 'size().width',
    '[style.height.px]': 'size().height',
    '(pointerdown)': 'onPointerDown($event)',
    '(focusin)': 'picked.emit()',
    '(keydown.delete)': 'onDelete($event)',
  },
})
export class BoardCardComponent {
  readonly card = input.required<BoardCard>();
  /** The suspect's name or the exhibit's name. Empty for a note. */
  readonly title = input('');
  /** The exhibit code, e.g. "E07". Empty for the other cards. */
  readonly code = input('');
  readonly selected = input(false);

  /** A pointer went down on a part of the card that can be dragged. */
  readonly grabbed = output<PointerEvent>();
  /** The card was clicked or got the focus. */
  readonly picked = output<void>();
  /** The x button, or the Delete key. */
  readonly removed = output<void>();
  /** The player typed on a note. */
  readonly textChanged = output<string>();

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
    // Inside the text field or on the x button, the pointer does its usual job: no drag
    if ((event.target as HTMLElement).closest('textarea, button') === null) {
      this.grabbed.emit(event);
    }
  }

  /** In a note's text field, Delete deletes characters and must never remove the card. */
  protected onDelete(event: Event): void {
    if (event.target instanceof HTMLTextAreaElement) {
      return;
    }
    event.preventDefault();
    this.removed.emit();
  }

  protected onInput(event: Event): void {
    this.textChanged.emit((event.target as HTMLTextAreaElement).value);
  }
}
