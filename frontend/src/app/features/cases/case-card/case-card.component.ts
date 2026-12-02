import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CaseFile } from '../../../core/models/case-file.model';
import { DifficultyTagComponent } from '../../../shared/components/difficulty-tag/difficulty-tag.component';
import { DraftTagComponent } from '../../../shared/components/draft-tag/draft-tag.component';
import { CaseRefPipe } from '../../../shared/pipes/case-ref.pipe';

/** Where the visitor stands on one case. OWN = they wrote it, so they cannot solve it. */
export type PlayerStatus = 'SOLVED' | 'NOT_SOLVED' | 'SIGNED_OUT' | 'OWN';

const STATUS_LABELS: Record<PlayerStatus, string> = {
  SOLVED: 'Solved',
  NOT_SOLVED: 'Not solved',
  SIGNED_OUT: 'Sign in to track',
  OWN: 'Your case',
};

/** Reusable: one case of the catalog. It only shows what the parent gives it and makes no request. */
@Component({
  selector: 'app-case-card',
  imports: [RouterLink, CaseRefPipe, DifficultyTagComponent, DraftTagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './case-card.component.html',
  styleUrl: './case-card.component.scss',
})
export class CaseCardComponent {
  readonly caseFile = input.required<CaseFile>();
  /** null = not known (still loading, or the request failed): then no label is shown. */
  readonly status = input<PlayerStatus | null>(null);

  protected readonly statusLabel = computed(() => {
    const status = this.status();
    return status === null ? null : STATUS_LABELS[status];
  });
}
