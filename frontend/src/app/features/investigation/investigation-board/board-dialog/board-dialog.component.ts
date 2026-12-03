import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Evidence } from '../../../../core/models/evidence.model';
import { Suspect } from '../../../../core/models/suspect.model';
import { trapTab } from '../../../../core/utils/focus-trap';
import { CaseRefPipe } from '../../../../shared/pipes/case-ref.pipe';
import { BoardCardComponent } from '../board-card/board-card.component';
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  BoardCard,
  BoardEvidence,
  BoardState,
  BoardSuspect,
  CARD_SIZES,
  Position,
  TrayItem,
  add,
  move,
  remove,
  setText,
} from '../board-state';
import { BoardTrayComponent, TrayGrab } from '../board-tray/board-tray.component';

/** What is being dragged: an entry of the tray, or a card already on the board. */
type Dragged =
  | { from: 'tray'; item: TrayItem; label: string }
  | { from: 'board'; key: string; origin: Position };

/** A drag in progress: where the pointer started and where it is now, in window pixels. */
type Drag = Dragged & {
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
};

/**
 * Reusable: the "Investigation board", a modal dialog where the player lays out a theory.
 * It only displays and emits. It injects no service and sends nothing: the parent gives it the board
 * through `board`, receives every change through `boardChange`, and does the saving.
 * It never says whether a theory is right.
 */
@Component({
  selector: 'app-investigation-board-dialog',
  imports: [BoardCardComponent, BoardTrayComponent, CaseRefPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './board-dialog.component.html',
  styleUrl: './board-dialog.component.scss',
  // Listened on the whole document: a drag goes on even when the pointer leaves the card.
  host: {
    '(document:keydown.escape)': 'onEscape()',
    '(document:keydown.tab)': 'onTab($event)',
    '(document:keydown.shift.tab)': 'onTab($event)',
    '(document:pointermove)': 'onPointerMove($event)',
    '(document:pointerup)': 'onPointerUp($event)',
    '(document:pointercancel)': 'cancelDrag()',
  },
})
export class InvestigationBoardDialogComponent {
  readonly caseCode = input.required<string>();
  readonly caseTitle = input.required<string>();
  readonly suspects = input.required<Suspect[]>();
  readonly evidence = input.required<Evidence[]>();
  readonly board = input.required<BoardState>();

  /** The board after a change made by the player. */
  readonly boardChange = output<BoardState>();
  /** Close button or Escape. */
  readonly closed = output<void>();

  protected readonly width = BOARD_WIDTH;
  protected readonly height = BOARD_HEIGHT;

  /** Only what the board may show. The template never sees the rest of a suspect or an exhibit. */
  protected readonly safeSuspects = computed<BoardSuspect[]>(() =>
    this.suspects().map(({ id, name }) => ({ id, name })),
  );
  protected readonly safeEvidence = computed<BoardEvidence[]>(() =>
    this.evidence().map(({ id, code, name }) => ({ id, code, name })),
  );

  protected readonly usedKeys = computed(() => new Set(this.board().cards.map((c) => c.key)));

  protected readonly selectedKey = signal<string | null>(null);
  protected readonly drag = signal<Drag | null>(null);

  /** The cards as drawn: a card being dragged follows the pointer before the move is final. */
  protected readonly cards = computed(() => {
    const drag = this.drag();
    if (drag?.from !== 'board') {
      return this.board().cards;
    }
    return move(this.board(), drag.key, ...this.target(drag)).cards;
  });

  /** The name that follows the pointer while an entry of the tray is dragged. */
  protected readonly ghost = computed(() => {
    const drag = this.drag();
    return drag?.from === 'tray' ? { label: drag.label, x: drag.x, y: drag.y } : null;
  });

  private readonly dialog = viewChild.required<ElementRef<HTMLElement>>('dialog');
  private readonly closeButton = viewChild.required<ElementRef<HTMLElement>>('closeButton');
  private readonly viewport = viewChild.required<ElementRef<HTMLElement>>('viewport');
  private readonly surface = viewChild.required<ElementRef<HTMLElement>>('surface');

  /** What had the focus before the dialog took it. */
  private previousFocus: HTMLElement | null = null;

  constructor() {
    afterNextRender(() => {
      this.previousFocus = document.activeElement as HTMLElement | null;
      this.closeButton().nativeElement.focus();
    });
    inject(DestroyRef).onDestroy(() => this.previousFocus?.focus());
  }

  protected titleOf(card: BoardCard): string {
    if (card.kind === 'note') {
      return '';
    }
    const list: { id: number; name: string }[] =
      card.kind === 'suspect' ? this.safeSuspects() : this.safeEvidence();
    return list.find((item) => item.id === card.refId)?.name ?? '';
  }

  protected codeOf(card: BoardCard): string {
    return card.kind === 'evidence'
      ? (this.safeEvidence().find((e) => e.id === card.refId)?.code ?? '')
      : '';
  }

  // ---------- dragging ----------

  protected grabTray({ item, label, event }: TrayGrab): void {
    this.startDrag({ from: 'tray', item, label }, event);
  }

  protected grabCard(card: BoardCard, event: PointerEvent): void {
    this.startDrag({ from: 'board', key: card.key, origin: { x: card.x, y: card.y } }, event);
  }

  /** Only the main button, and one drag at a time. */
  private startDrag(dragged: Dragged, event: PointerEvent): void {
    if (event.button !== 0 || this.drag() !== null) {
      return;
    }
    const { pointerId, clientX, clientY } = event;
    this.drag.set({
      ...dragged,
      pointerId,
      startX: clientX,
      startY: clientY,
      x: clientX,
      y: clientY,
    });
  }

  protected onPointerMove(event: PointerEvent): void {
    const drag = this.drag();
    if (drag !== null && event.pointerId === drag.pointerId) {
      this.drag.set({ ...drag, x: event.clientX, y: event.clientY });
    }
  }

  protected onPointerUp(event: PointerEvent): void {
    const current = this.drag();
    if (current === null || event.pointerId !== current.pointerId) {
      return;
    }
    const drag: Drag = { ...current, x: event.clientX, y: event.clientY };
    this.drag.set(null);

    if (drag.from === 'board') {
      // a click without any movement only selects the card
      if (drag.x !== drag.startX || drag.y !== drag.startY) {
        this.change(move(this.board(), drag.key, ...this.target(drag)));
      }
    } else if (this.isOverBoard(drag.x, drag.y)) {
      // the new card is centred under the pointer
      const rect = this.surface().nativeElement.getBoundingClientRect();
      const size = CARD_SIZES[drag.item.kind];
      const x = drag.x - rect.left - size.width / 2;
      const y = drag.y - rect.top - size.height / 2;
      this.change(add(this.board(), drag.item, x, y));
    }
  }

  protected cancelDrag(): void {
    this.drag.set(null);
  }

  /** Where a dragged card goes: its start place plus the distance the pointer travelled. */
  private target(drag: Drag & { from: 'board' }): [number, number] {
    return [drag.origin.x + drag.x - drag.startX, drag.origin.y + drag.y - drag.startY];
  }

  /**
   * The drop zone is the part of the board that can be seen: inside the board itself AND inside the
   * scrolling window around it (a hidden part of a wide board lies under the tray).
   */
  private isOverBoard(x: number, y: number): boolean {
    return [this.viewport(), this.surface()].every((ref) => {
      const r = ref.nativeElement.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    });
  }

  // ---------- cards ----------

  /** A click on the bare board unselects. */
  protected onSurfacePointerDown(event: Event): void {
    if (event.target === this.surface().nativeElement) {
      this.selectedKey.set(null);
    }
  }

  protected removeCard(key: string): void {
    this.selectedKey.set(null);
    this.change(remove(this.board(), key));
    // the card that had the focus is gone: keep the focus inside the dialog
    this.surface().nativeElement.focus();
  }

  protected writeNote(key: string, text: string): void {
    this.change(setText(this.board(), key, text));
  }

  /** The pure functions give back the same object when nothing changes: nothing to tell then. */
  private change(next: BoardState): void {
    if (next !== this.board()) {
      this.boardChange.emit(next);
    }
  }

  // ---------- keys ----------

  /** Escape cancels a drag first; with nothing to cancel it closes the board. */
  protected onEscape(): void {
    if (this.drag() !== null) {
      this.cancelDrag();
    } else {
      this.closed.emit();
    }
  }

  protected onTab(event: Event): void {
    trapTab(event as KeyboardEvent, this.dialog().nativeElement);
  }
}
