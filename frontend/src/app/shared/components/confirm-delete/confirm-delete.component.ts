import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, signal } from '@angular/core';

/**
 * Reusable delete button that asks "sure?" before doing anything.
 * The parent listens to (confirmed) and performs the real deletion.
 */
@Component({
  selector: 'app-confirm-delete',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (asking()) {
      <span class="ask">
        <span class="label">Delete {{ subject }}?</span>
        <button type="button" class="btn danger small" (click)="confirm()">Yes, delete</button>
        <button type="button" class="btn small" (click)="asking.set(false)">Cancel</button>
      </span>
    } @else {
      <button type="button" class="btn danger small" (click)="asking.set(true)">Delete</button>
    }
  `,
  styles: `
    .ask { display: inline-flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
  `,
})
export class ConfirmDeleteComponent {
  /** Words shown in the question, e.g. "this suspect". */
  @Input() subject = 'this item';

  /** Fired once the user has confirmed. */
  @Output() confirmed = new EventEmitter<void>();

  protected readonly asking = signal(false);

  protected confirm(): void {
    this.asking.set(false);
    this.confirmed.emit();
  }
}
