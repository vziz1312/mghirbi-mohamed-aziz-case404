import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Evidence } from '../../../core/models/evidence.model';
import { RightAccusation } from '../../../core/models/investigation.model';

/**
 * Reusable: the "case solved" view.
 *  - right after a correct answer, `result` holds points, explanation and key evidence;
 *  - after a page refresh `result` is null (my-status does not carry the explanation), so only
 *    the solved state and the link back are shown.
 * It never asks the server for anything.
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
  readonly result = input<RightAccusation | null>(null);
  readonly evidence = input<Evidence[]>([]);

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
