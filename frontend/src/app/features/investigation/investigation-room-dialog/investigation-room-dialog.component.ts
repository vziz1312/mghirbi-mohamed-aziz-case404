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
import { Evidence } from '../../../core/models/evidence.model';
import { FlagRequest, MAX_WRONG_FLAGS } from '../../../core/models/investigation.model';
import { Suspect } from '../../../core/models/suspect.model';
import { trapTab } from '../../../core/utils/focus-trap';
import { CaseRefPipe } from '../../../shared/pipes/case-ref.pipe';

/**
 * What the last "Present" gave. `statementId` says which statement it was about.
 *  - broken: right pair; wrong: wrong pair, one credibility lost; repeat: a pair already tried, nothing lost;
 *  - error: the request failed (shown in red).
 */
export interface RoomOutcome {
  kind: 'broken' | 'wrong' | 'repeat' | 'error';
  statementId: number;
  text: string;
}

/**
 * Reusable: the "Investigation room", a modal dialog where the player picks a statement and presents
 * one evidence item against it. It only displays and emits: the parent creates it with @if, sends the
 * request, and removes it on `closed`. Its one piece of state is the selected statement. Credibility
 * and broken statements come from the server through the parent, so closing the room resets nothing.
 * It takes the focus when it appears and gives it back when it is removed.
 */
@Component({
  selector: 'app-investigation-room-dialog',
  imports: [CaseRefPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './investigation-room-dialog.component.html',
  styleUrl: './investigation-room-dialog.component.scss',
  // Listened on the whole document, so the keys still work after a click on the dark backdrop.
  host: {
    '(document:keydown.escape)': 'onEscape()',
    '(document:keydown.tab)': 'onTab($event)',
    '(document:keydown.shift.tab)': 'onTab($event)',
  },
})
export class InvestigationRoomDialogComponent {
  readonly caseCode = input.required<string>();
  readonly caseTitle = input.required<string>();
  readonly suspects = input.required<Suspect[]>();
  readonly evidence = input.required<Evidence[]>();
  /** Statements the server confirmed as contradicted: stamped and struck through. */
  readonly brokenIds = input<ReadonlySet<number>>(new Set());
  /** Wrong flags the player still has, or null while unknown. */
  readonly credibilityLeft = input<number | null>(null);
  /** The case is solved: everything can be read, nothing can be presented. */
  readonly readOnly = input(false);
  /** The flag request is running. */
  readonly submitting = input(false);
  /** Where the load of the player's findings (GET my-flags) stands. */
  readonly flagsStatus = input<'loading' | 'error' | 'ready'>('ready');
  readonly loadError = input<string | null>(null);
  readonly outcome = input<RoomOutcome | null>(null);

  /** The player pressed "Present" with a statement selected. */
  readonly present = output<FlagRequest>();
  /** Close button or Escape. */
  readonly closed = output<void>();
  /** "Try again" after the findings failed to load. */
  readonly retry = output<void>();

  protected readonly dots = Array.from({ length: MAX_WRONG_FLAGS }, (_, index) => index);
  protected readonly maxCredibility = MAX_WRONG_FLAGS;

  private readonly selectedId = signal<number | null>(null);

  /** Each suspect with their sentences in the order they were said. */
  protected readonly testimonies = computed(() =>
    this.suspects().map((suspect) => ({
      suspect,
      statements: [...suspect.statements].sort((a, b) => a.position - b.position),
    })),
  );

  protected readonly hasStatements = computed(() =>
    this.suspects().some((suspect) => suspect.statements.length > 0),
  );

  /** The selected statement, or null. A sentence that is no longer in the list is not selected. */
  protected readonly selected = computed(() => {
    const id = this.selectedId();
    const exists = this.suspects().some((suspect) => suspect.statements.some((s) => s.id === id));
    return exists ? id : null;
  });

  protected readonly outOfCredibility = computed(() => this.credibilityLeft() === 0);

  /** Presenting is offered at all (the buttons are shown). */
  protected readonly presentable = computed(() => !this.readOnly() && this.hasStatements());

  /** A press on "Present" would send something. */
  protected readonly canPresent = computed(
    () =>
      this.presentable() &&
      this.flagsStatus() === 'ready' &&
      !this.outOfCredibility() &&
      !this.submitting() &&
      this.selected() !== null,
  );

  /** The outcome of the selected statement only: picking another one clears the old message. */
  private readonly currentOutcome = computed(() => {
    const outcome = this.outcome();
    return outcome !== null && outcome.statementId === this.selected() ? outcome : null;
  });

  protected readonly errorText = computed(() => {
    const outcome = this.currentOutcome();
    return outcome?.kind === 'error' ? outcome.text : null;
  });

  /** The line of guidance or result, read out by screen readers. Errors are shown apart. */
  protected readonly message = computed(() => {
    const outcome = this.currentOutcome();
    if (this.readOnly()) {
      return 'Case solved. Read only.';
    }
    if (this.flagsStatus() === 'loading') {
      return 'Checking your findings…';
    }
    if (this.flagsStatus() === 'error' || !this.hasStatements() || this.evidence().length === 0) {
      return '';
    }
    if (this.submitting()) {
      return 'Checking…';
    }
    if (outcome?.kind === 'broken') {
      return outcome.text;
    }
    if (this.outOfCredibility()) {
      return 'Your credibility is gone. The suspects stop talking.';
    }
    if (outcome !== null) {
      return outcome.kind === 'error' ? '' : outcome.text;
    }
    return this.selected() === null
      ? 'Pick a statement you do not believe.'
      : 'Now present the evidence that breaks it.';
  });

  private readonly dialog = viewChild.required<ElementRef<HTMLElement>>('dialog');
  private readonly closeButton = viewChild.required<ElementRef<HTMLElement>>('closeButton');

  /** What had the focus before the dialog took it. */
  private previousFocus: HTMLElement | null = null;

  constructor() {
    afterNextRender(() => {
      this.previousFocus = document.activeElement as HTMLElement | null;
      this.closeButton().nativeElement.focus();
    });
    inject(DestroyRef).onDestroy(() => this.previousFocus?.focus());
  }

  /** True only for the statement that was just broken: its stamp slams, older stamps stay still. */
  protected isFresh(statementId: number): boolean {
    const outcome = this.outcome();
    return outcome?.kind === 'broken' && outcome.statementId === statementId;
  }

  protected select(statementId: number): void {
    this.selectedId.set(statementId);
  }

  protected presentEvidence(evidenceId: number): void {
    const statementId = this.selected();
    // The buttons use aria-disabled (they keep the focus), so the click still arrives and is ignored here.
    if (!this.canPresent() || statementId === null) {
      return;
    }
    this.present.emit({ statementId, evidenceId });
  }

  protected onEscape(): void {
    this.closed.emit();
  }

  protected onTab(event: Event): void {
    trapTab(event as KeyboardEvent, this.dialog().nativeElement);
  }
}
