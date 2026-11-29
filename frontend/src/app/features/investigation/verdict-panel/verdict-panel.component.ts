import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Evidence } from '../../../core/models/evidence.model';
import { MySolution } from '../../../core/models/investigation.model';

/**
 * Reusable: the "case solved" view.
 *  - `result` holds points, explanation and key evidence: a fresh correct answer, or what
 *    GET my-solution returned after a page refresh;
 *  - while the page loads that verdict, `loading` shows a status; if it failed, `errorMessage`
 *    shows it with a "Try again" button (`retry`). The solved state and the link back stay visible.
 * It never asks the server for anything: the page owns the request.
 */
@Component({
  selector: 'app-verdict-panel',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './verdict-panel.component.html',
  styleUrl: './verdict-panel.component.scss',
})
export class VerdictPanelComponent {
  readonly caseId = input.required<number>();
  readonly result = input<MySolution | null>(null);
  readonly evidence = input<Evidence[]>([]);
  /** The page is loading the verdict (after a refresh). */
  readonly loading = input(false);
  /** The message of a failed load, or null. */
  readonly errorMessage = input<string | null>(null);

  /** The user pressed "Try again" after the verdict failed to load. */
  readonly retry = output<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** The exhibits that proved the case, in the order the player sees them. */
  protected readonly keyEvidence = computed(() => {
    const ids = new Set(this.result()?.keyEvidenceIds ?? []);
    return this.evidence().filter((e) => ids.has(e.id));
  });

  constructor() {
    // A new verdict moves keyboard and screen-reader focus to its heading.
    afterNextRender(() => {
      if (this.result() !== null) {
        this.host.nativeElement.querySelector<HTMLElement>('h2')?.focus();
      }
    });
  }
}
