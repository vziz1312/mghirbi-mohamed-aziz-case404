import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { TrailEntry } from '../board-state';

/**
 * Reusable: the right panel "My trail": each string of the board read as a sentence, and "Clear
 * board", which asks for a confirmation first. It never says whether a sentence is right.
 */
@Component({
  selector: 'app-board-trail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './board-trail.component.html',
  styleUrl: './board-trail.component.scss',
  host: { '(keydown.escape)': 'onEscape($event)' },
})
export class BoardTrailComponent {
  readonly entries = input.required<TrailEntry[]>();
  /** Nothing on the board: nothing to clear. */
  readonly empty = input.required<boolean>();

  /** The player confirmed "Clear board". */
  readonly cleared = output<void>();

  protected readonly asking = signal(false);

  private readonly injector = inject(Injector);
  private readonly clearButton = viewChild<ElementRef<HTMLElement>>('clearButton');
  private readonly keepButton = viewChild<ElementRef<HTMLElement>>('keepButton');

  /** The focus goes to "Keep", the harmless answer. */
  protected ask(): void {
    this.asking.set(true);
    afterNextRender(() => this.keepButton()?.nativeElement.focus(), { injector: this.injector });
  }

  protected keep(): void {
    this.asking.set(false);
    afterNextRender(() => this.clearButton()?.nativeElement.focus(), { injector: this.injector });
  }

  protected confirm(): void {
    this.asking.set(false);
    this.cleared.emit();
  }

  /** While the question is shown, Escape answers "Keep" and must not close the whole board. */
  protected onEscape(event: Event): void {
    if (this.asking()) {
      event.stopPropagation();
      this.keep();
    }
  }
}
