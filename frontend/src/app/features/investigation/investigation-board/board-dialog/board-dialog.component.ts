import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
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
import { BoardStringEditorComponent } from '../board-string-editor/board-string-editor.component';
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  BoardCard,
  BoardEvidence,
  BoardState,
  BoardSuspect,
  CARD_SIZES,
  Position,
  StringKind,
  TrayItem,
  add,
  cardAt,
  centre,
  connect,
  disconnect,
  drawnStrings,
  emptyBoard,
  freeSpot,
  move,
  remove,
  setKind,
  setLabel,
  setText,
  stringId,
  trail,
} from '../board-state';
import { BoardStringsComponent, DraftLine } from '../board-strings/board-strings.component';
import { BoardTrailComponent } from '../board-trail/board-trail.component';
import { BoardTrayComponent, TrayGrab } from '../board-tray/board-tray.component';

/** Narrower than this, the board is replaced by a message. */
export const SMALL_SCREEN = '(max-width: 899px)';

/** What is being dragged: an entry of the tray, a card of the board, or a new string. */
type Dragged =
  | { from: 'tray'; item: TrayItem; label: string }
  | { from: 'board'; key: string; origin: Position }
  | { from: 'handle'; key: string };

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
  imports: [
    BoardCardComponent,
    BoardStringEditorComponent,
    BoardStringsComponent,
    BoardTrailComponent,
    BoardTrayComponent,
    CaseRefPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './board-dialog.component.html',
  styleUrl: './board-dialog.component.scss',
  // Listened on the whole document: a drag goes on even when the pointer leaves the card.
  host: {
    '(document:keydown.escape)': 'onEscape($event)',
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
  /** The browser refused the last save. */
  readonly notSaved = input(false);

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

  // ----- strings -----
  private readonly pickedString = signal<string | null>(null);
  /** The card a keyboard string was started from. */
  private readonly linkStart = signal<string | null>(null);
  /** Read out by screen readers, never shown. */
  protected readonly announcement = signal('');

  protected readonly lines = computed(() => drawnStrings(this.cards(), this.board().strings));
  protected readonly trailEntries = computed(() =>
    trail(this.board(), this.safeSuspects(), this.safeEvidence()),
  );
  protected readonly names = computed(
    () => new Map(this.trailEntries().map((entry) => [entry.id, entry.text])),
  );

  /** The selected string, or null (also when it has just been deleted). */
  protected readonly selectedLine = computed(
    () => this.lines().find((line) => line.id === this.pickedString()) ?? null,
  );

  protected readonly linkFrom = computed(() => {
    const key = this.linkStart();
    return key !== null && this.usedKeys().has(key) ? key : null;
  });

  /** The line that follows the pointer while a string is dragged out of a card. */
  protected readonly draft = computed<DraftLine | null>(() => {
    const drag = this.drag();
    if (drag?.from !== 'handle') {
      return null;
    }
    const card = this.board().cards.find((c) => c.key === drag.key);
    if (!card) {
      return null;
    }
    const start = centre(card);
    const end = this.onBoardPoint(drag.x, drag.y);
    return { x1: start.x, y1: start.y, x2: end.x, y2: end.y };
  });

  // ----- small screen -----
  private readonly media = window.matchMedia?.(SMALL_SCREEN);
  protected readonly smallScreen = signal(this.media?.matches ?? false);

  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly dialog = viewChild.required<ElementRef<HTMLElement>>('dialog');
  private readonly closeButton = viewChild.required<ElementRef<HTMLElement>>('closeButton');
  // not there on a small screen
  private readonly viewport = viewChild<ElementRef<HTMLElement>>('viewport');
  private readonly surface = viewChild<ElementRef<HTMLElement>>('surface');

  /** What had the focus before the dialog took it. */
  private previousFocus: HTMLElement | null = null;

  constructor() {
    afterNextRender(() => {
      this.previousFocus = document.activeElement as HTMLElement | null;
      this.closeButton().nativeElement.focus();
    });
    const onResize = (event: MediaQueryListEvent) => {
      // the board leaves the screen: nothing stays half done
      this.drag.set(null);
      this.pickedString.set(null);
      this.linkStart.set(null);
      this.smallScreen.set(event.matches);
    };
    this.media?.addEventListener('change', onResize);
    inject(DestroyRef).onDestroy(() => {
      this.media?.removeEventListener('change', onResize);
      this.previousFocus?.focus();
    });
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

  protected grabString(card: BoardCard, event: PointerEvent): void {
    this.startDrag({ from: 'handle', key: card.key }, event);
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
      const point = this.onBoardPoint(drag.x, drag.y);
      if (drag.from === 'handle') {
        const end = cardAt(this.board(), point.x, point.y);
        if (end !== null) {
          this.tie(drag.key, end.key);
        }
      } else {
        // the new card is centred under the pointer
        const size = CARD_SIZES[drag.item.kind];
        this.change(
          add(this.board(), drag.item, point.x - size.width / 2, point.y - size.height / 2),
        );
      }
    }
  }

  protected cancelDrag(): void {
    this.drag.set(null);
  }

  /** Where a dragged card goes: its start place plus the distance the pointer travelled. */
  private target(drag: Drag & { from: 'board' }): [number, number] {
    return [drag.origin.x + drag.x - drag.startX, drag.origin.y + drag.y - drag.startY];
  }

  /** A point of the window, counted from the top left corner of the board. */
  private onBoardPoint(x: number, y: number): Position {
    const rect = this.surface()?.nativeElement.getBoundingClientRect();
    return { x: x - (rect?.left ?? 0), y: y - (rect?.top ?? 0) };
  }

  /**
   * The drop zone is the part of the board that can be seen: inside the board itself AND inside the
   * scrolling window around it (a hidden part of a wide board lies under the side panels).
   */
  private isOverBoard(x: number, y: number): boolean {
    return [this.viewport(), this.surface()].every((ref) => {
      const r = ref?.nativeElement.getBoundingClientRect();
      return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    });
  }

  // ---------- cards ----------

  protected pickCard(key: string): void {
    this.selectedKey.set(key);
    this.pickedString.set(null);
  }

  /** A click on the bare board unselects. */
  protected onSurfacePointerDown(event: Event): void {
    if (event.target === this.surface()?.nativeElement) {
      this.selectedKey.set(null);
      this.pickedString.set(null);
    }
  }

  protected removeCard(key: string): void {
    this.selectedKey.set(null);
    this.change(remove(this.board(), key));
    // the card that had the focus is gone: keep the focus inside the dialog
    this.focusSurface();
  }

  protected writeNote(key: string, text: string): void {
    this.change(setText(this.board(), key, text));
  }

  protected nudge(card: BoardCard, step: Position): void {
    // while a string is being tied, the arrows do nothing
    if (this.linkFrom() === null) {
      this.change(move(this.board(), card.key, card.x + step.x, card.y + step.y));
    }
  }

  /** Enter on a tray entry: the card goes to a free place and gets the focus. */
  protected place(item: TrayItem): void {
    const spot = freeSpot(this.board());
    const next = add(this.board(), item, spot.x, spot.y);
    if (next === this.board()) {
      return;
    }
    const key = next.cards[next.cards.length - 1].key;
    this.change(next);
    this.focusLater(`[data-card-key="${key}"]`);
  }

  // ---------- strings ----------

  /**
   * Selects a string and moves the focus into its editor. Without this the keyboard could not get
   * there: Tab from the tag passes the cards first, and a card taking the focus closes the editor.
   */
  protected pickString(id: string): void {
    this.pickedString.set(id);
    this.selectedKey.set(null);
    this.focusLater('app-board-string-editor [aria-pressed="true"]');
  }

  protected startString(key: string): void {
    this.linkStart.set(key);
    this.pickedString.set(null);
    this.announcement.set('String started. Tab to another card and press Enter. Escape cancels.');
  }

  /** Enter on a card while a string is being tied with the keyboard. */
  protected finishString(key: string): void {
    const from = this.linkFrom();
    if (from === null || from === key) {
      return;
    }
    this.linkStart.set(null);
    this.tie(from, key);
    this.announcement.set('String tied. Choose its kind.');
  }

  /** Ties two cards (or finds the string they already have) and opens its editor. */
  private tie(from: string, to: string): void {
    if (from !== to) {
      this.change(connect(this.board(), from, to));
      this.pickString(stringId(from, to));
    }
  }

  protected changeKind(id: string, kind: StringKind): void {
    this.change(setKind(this.board(), id, kind));
  }

  protected changeLabel(id: string, label: string): void {
    this.change(setLabel(this.board(), id, label));
  }

  protected deleteString(id: string): void {
    this.pickedString.set(null);
    this.change(disconnect(this.board(), id));
    this.focusSurface();
  }

  protected clearBoard(): void {
    this.selectedKey.set(null);
    this.pickedString.set(null);
    this.linkStart.set(null);
    this.change(emptyBoard());
    this.focusSurface();
  }

  /** The pure functions give back the same object when nothing changes: nothing to tell then. */
  private change(next: BoardState): void {
    if (next !== this.board()) {
      this.boardChange.emit(next);
    }
  }

  // ---------- focus and keys ----------

  private focusSurface(): void {
    this.surface()?.nativeElement.focus();
  }

  private focus(selector: string): void {
    this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus();
  }

  /** For something that appears only after the parent has given the new board back. */
  private focusLater(selector: string): void {
    afterNextRender(() => this.focus(selector), { injector: this.injector });
  }

  /**
   * Escape undoes one thing at a time: a drag, then leaving a text field, then a string being tied,
   * then the string editor. Only when none of those is going on does it close the board.
   */
  protected onEscape(event: Event): void {
    const target = event.target;
    if (this.drag() !== null) {
      this.cancelDrag();
    } else if (target instanceof HTMLTextAreaElement) {
      // a note: the focus goes back to its card
      target.closest<HTMLElement>('app-board-card')?.focus();
    } else if (target instanceof HTMLInputElement) {
      // the label of a string: close its editor
      this.closeEditor();
    } else if (this.linkFrom() !== null) {
      this.linkStart.set(null);
      this.announcement.set('String cancelled.');
    } else if (this.selectedLine() !== null) {
      this.closeEditor();
    } else {
      this.closed.emit();
    }
  }

  /** The focus goes back to the tag of the string that was being edited. */
  private closeEditor(): void {
    const id = this.pickedString();
    this.pickedString.set(null);
    this.focus(`[data-string-id="${id}"]`);
  }

  protected onTab(event: Event): void {
    trapTab(event as KeyboardEvent, this.dialog().nativeElement);
  }
}
