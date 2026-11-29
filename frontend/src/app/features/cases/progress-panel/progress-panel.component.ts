import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Difficulty } from '../../../core/models/case-file.model';
import { MAX_ATTEMPTS, MyStatus, POINTS_BY_DIFFICULTY } from '../../../core/models/investigation.model';
import { LoadState } from '../../../core/utils/load-state';

/**
 * Where the player stands on a case: points available, attempts left and the state.
 * It only shows what the page gives it: it makes no request and knows no solution.
 */
@Component({
  selector: 'app-progress-panel',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './progress-panel.component.html',
  styleUrl: './progress-panel.component.scss',
})
export class ProgressPanelComponent {
  readonly caseId = input.required<number>();
  readonly difficulty = input.required<Difficulty>();
  readonly loggedIn = input.required<boolean>();
  /** True when the logged-in user wrote this case (the server refuses their accusations). */
  readonly isAuthor = input(false);
  /** The player's status. Ignored when logged out. */
  readonly status = input<LoadState<MyStatus>>({ status: 'loading' });

  /** The user pressed "Try again" after the status failed to load. */
  readonly retry = output<void>();

  protected readonly maxAttempts = MAX_ATTEMPTS;
  protected readonly points = computed(() => POINTS_BY_DIFFICULTY[this.difficulty()]);
  /** Points the player really earned, once the case is solved. Null otherwise: "available" is shown instead. */
  protected readonly earned = computed(() => {
    const s = this.status();
    return s.status === 'ready' && s.data.solved ? s.data.pointsEarned : null;
  });
  protected readonly returnUrl = computed(() => `/cases/${this.caseId()}`);

  protected stateOf(s: MyStatus): { label: string; key: 'solved' | 'locked' | 'open' } {
    if (s.solved) return { label: 'Solved', key: 'solved' };
    if (s.locked) return { label: 'Locked, no attempts left', key: 'locked' };
    return { label: 'Not solved yet', key: 'open' };
  }
}
