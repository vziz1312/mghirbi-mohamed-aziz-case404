import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { CaseRefPipe } from '../../../shared/pipes/case-ref.pipe';

/**
 * Reusable: the "case solved" celebration, a modal dialog over the page.
 * It only displays what it is given. The parent creates it with @if and removes it on `closed`.
 *  - "Back to cases" is a link to /cases;
 *  - "Review the case" and Escape emit `closed`: the player stays on the page.
 * It takes the focus when it appears and gives it back when it is removed.
 */
@Component({
  selector: 'app-case-solved-overlay',
  imports: [RouterLink, CaseRefPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './case-solved-overlay.component.html',
  styleUrl: './case-solved-overlay.component.scss',
  // Listened on the whole document, so the keys still work after a click on the dark backdrop.
  // Angular removes these listeners itself when the component is destroyed.
  host: {
    '(document:keydown.escape)': 'onEscape()',
    '(document:keydown.tab)': 'onTab($event)',
    '(document:keydown.shift.tab)': 'onShiftTab($event)',
  },
})
export class CaseSolvedOverlayComponent {
  readonly caseCode = input.required<string>();
  readonly caseTitle = input.required<string>();
  readonly suspectCount = input.required<number>();
  readonly evidenceCount = input.required<number>();
  readonly attemptsUsed = input.required<number>();
  readonly maxAttempts = input.required<number>();

  /** The player wants to close the overlay and look at the page again. */
  readonly closed = output<void>();

  /** The text of the live region. Empty at first: a screen reader only reads a change. */
  protected readonly announcement = signal('');

  /** The first and the last control of the dialog (Tab goes round between them). */
  private readonly first = viewChild.required<ElementRef<HTMLElement>>('first');
  private readonly last = viewChild.required<ElementRef<HTMLElement>>('last');

  /** What had the focus before the overlay took it. */
  private previousFocus: HTMLElement | null = null;

  constructor() {
    // `read` runs after the other afterNextRender callbacks. The verdict panel focuses its heading at the same
    // moment, so this makes sure the overlay wins, and that the heading is what we give the focus back to.
    afterNextRender({
      read: () => {
        this.previousFocus = document.activeElement as HTMLElement | null;
        this.first().nativeElement.focus();
        this.announcement.set('Case solved');
      },
    });
    inject(DestroyRef).onDestroy(() => this.previousFocus?.focus());
  }

  protected onEscape(): void {
    this.closed.emit();
  }

  /** Tab on the last control (or outside the controls) goes to the first one. */
  protected onTab(event: Event): void {
    this.wrap(event, this.last(), this.first());
  }

  /** Shift+Tab on the first control (or outside the controls) goes to the last one. */
  protected onShiftTab(event: Event): void {
    this.wrap(event, this.first(), this.last());
  }

  /** aria-modal does not stop the Tab key by itself. Between the two ends the browser moves the focus as usual. */
  private wrap(event: Event, edge: ElementRef<HTMLElement>, target: ElementRef<HTMLElement>): void {
    const active = document.activeElement;
    const onControl = active === this.first().nativeElement || active === this.last().nativeElement;
    if (!onControl || active === edge.nativeElement) {
      event.preventDefault();
      target.nativeElement.focus();
    }
  }
}
