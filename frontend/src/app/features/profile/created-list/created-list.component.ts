import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CaseFile } from '../../../core/models/case-file.model';
import { LoadState } from '../../../core/utils/load-state';
import { DifficultyTagComponent } from '../../../shared/components/difficulty-tag/difficulty-tag.component';
import { DraftTagComponent } from '../../../shared/components/draft-tag/draft-tag.component';
import { CaseRefPipe } from '../../../shared/pipes/case-ref.pipe';

/**
 * Reusable: the "Cases created" list of the profile. The page gives it the LoadState of
 * GET /api/cases/mine, so this list has its own loading, error and "Try again" and a failure here never
 * hides the rest of the profile. It makes no request. Each title leads to the manager page of the case.
 */
@Component({
  selector: 'app-created-list',
  imports: [RouterLink, CaseRefPipe, DifficultyTagComponent, DraftTagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './created-list.component.html',
  styleUrl: './created-list.component.scss',
})
export class CreatedListComponent {
  readonly state = input.required<LoadState<CaseFile[]>>();

  /** The player pressed "Try again" after a failed load. */
  readonly retry = output<void>();

  /** The loaded cases, or an empty list while loading or after a failure. */
  protected readonly cases = computed(() => {
    const state = this.state();
    return state.status === 'ready' ? state.data : [];
  });
}
