import {
  ChangeDetectionStrategy,
  Component,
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
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAX_NOTE_LENGTH, PinRef, linkKey } from '../../../core/models/board.model';
import { LinkView, PinView } from '../../../core/utils/board-views';
import { FormFieldComponent } from '../../../shared/components/form-field/form-field.component';
import { BoardSurfaceComponent } from '../board-surface/board-surface.component';

/** One sentence for the live region. The id changes on every message, so the same sentence twice is read twice. */
export interface BoardStatus {
  id: number;
  text: string;
}

/**
 * Reusable: the player's private case board, in two views with a Board / List toggle (Board is the default).
 * Board: the pinned items as notes on a wall that can be moved (see board-surface). List: the pinned items
 * as ruled rows (a note under each), a form to connect two pins (two native selects and a Connect button)
 * and the list of connections.
 * It owns no data and makes no request: it shows what it is given and emits what the player asked for;
 * the page decides, saves, and answers back with `status`. Everything it prints is plain text
 * (interpolation only, never innerHTML), so a note or a sentence can never inject markup.
 * Keyboard and screen readers: every action is a real button, the status line is a live region, and after
 * an Unpin or a Disconnect the focus moves to the next row, or to the heading when there is none.
 */
@Component({
  selector: 'app-case-board',
  imports: [ReactiveFormsModule, FormFieldComponent, BoardSurfaceComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './case-board.component.html',
  styleUrl: './case-board.component.scss',
})
export class CaseBoardComponent {
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title');
  /** The line after the wall: the "Skip the board" link moves the focus here. Only exists in the Board view. */
  private readonly boardEnd = viewChild<ElementRef<HTMLElement>>('boardEnd');

  readonly pins = input.required<PinView[]>();
  readonly links = input.required<LinkView[]>();
  /** False when the browser would not save: the board says it will be lost on leaving the page. */
  readonly canSave = input(true);
  /** The last thing that happened (pinned, connected, refused...), shown and read out loud. */
  readonly status = input<BoardStatus | null>(null);

  /** The player pressed Unpin on a pin. */
  readonly unpinned = output<PinRef>();
  /** The player typed in the note of a pin (the whole note, not a difference). */
  readonly noteChanged = output<{ ref: PinRef; note: string }>();
  /** The player pressed Connect with two pins chosen. The page answers through `status`. */
  readonly connectRequested = output<{ from: PinRef; to: PinRef }>();
  /** The player pressed Disconnect on a connection. */
  readonly disconnected = output<{ a: PinRef; b: PinRef }>();

  /** The player moved a note on the wall (the page saves it). */
  readonly moved = output<{ ref: PinRef; x: number; y: number }>();
  /** A sentence from the wall (a move, a blocked move) for the page to put in the live region. */
  readonly message = output<string>();

  protected readonly maxNote = MAX_NOTE_LENGTH;

  /** Which view is shown. The wall is the default, the list is always one press away. */
  protected readonly view = signal<'board' | 'list'>('board');

  /** A connection needs two ends. */
  protected readonly canConnect = computed(() => this.pins().length >= 2);
  private readonly pinsByKey = computed(() => new Map(this.pins().map((p) => [p.key, p])));

  // Both ends are required. Same-pin, not-pinned and duplicates are refused by the service, and the
  // page turns its answer into a sentence (see board-messages.ts).
  protected readonly form = new FormGroup({
    from: new FormControl<string | null>(null, Validators.required),
    to: new FormControl<string | null>(null, Validators.required),
  });

  constructor() {
    // The selects only offer pins that exist: when a chosen pin is unpinned its choice is emptied,
    // and when the chosen pair has just become a connection both selects are emptied for the next one.
    effect(() => {
      const byKey = this.pinsByKey();
      const links = this.links();
      untracked(() => {
        const { from, to } = this.form.getRawValue();
        if (from !== null && !byKey.has(from)) {
          this.form.controls.from.reset();
        }
        if (to !== null && !byKey.has(to)) {
          this.form.controls.to.reset();
        }
        const a = from === null ? undefined : byKey.get(from);
        const b = to === null ? undefined : byKey.get(to);
        if (a !== undefined && b !== undefined && links.some((l) => l.key === linkKey(a.ref, b.ref))) {
          this.form.reset();
        }
      });
    });
  }

  /** "Skip the board": a keyboard user does not have to tab through every note to get past the wall. */
  protected skipBoard(event: Event): void {
    event.preventDefault();
    this.boardEnd()?.nativeElement.focus();
  }

  protected noteId(pin: PinView): string {
    return 'board-note-' + pin.key.replace(':', '-');
  }

  protected onNote(pin: PinView, event: Event): void {
    this.noteChanged.emit({ ref: pin.ref, note: (event.target as HTMLTextAreaElement).value });
  }

  protected connect(): void {
    this.form.markAllAsTouched();   // show both errors at once
    const { from, to } = this.form.getRawValue();
    const a = from === null ? undefined : this.pinsByKey().get(from);
    const b = to === null ? undefined : this.pinsByKey().get(to);
    if (this.form.invalid || a === undefined || b === undefined) {
      return;
    }
    this.connectRequested.emit({ from: a.ref, to: b.ref });
  }

  protected unpin(pin: PinView, index: number): void {
    this.unpinned.emit(pin.ref);
    this.focusRowAfterRender('[data-pin-row]', 'button.unpin', index);
  }

  protected disconnect(link: LinkView, index: number): void {
    this.disconnected.emit({ a: link.a.ref, b: link.b.ref });
    this.focusRowAfterRender('[data-link-row]', 'button.disconnect', index);
  }

  /**
   * A removed row takes the focus with it. Once the list is redrawn the row that took its place (same
   * index) gets the focus, or the heading of the board when it was the last one.
   */
  private focusRowAfterRender(rowSelector: string, buttonSelector: string, index: number): void {
    afterNextRender(
      () => {
        const rows = this.host.nativeElement.querySelectorAll<HTMLElement>(rowSelector);
        const next = rows[index]?.querySelector<HTMLElement>(buttonSelector);
        (next ?? this.title().nativeElement).focus();
      },
      { injector: this.injector },
    );
  }
}
