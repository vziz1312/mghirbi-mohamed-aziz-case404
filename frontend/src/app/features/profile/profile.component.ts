import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { initialOf } from '../../core/models/avatar';
import { CaseFile } from '../../core/models/case-file.model';
import { Profile } from '../../core/models/profile.model';
import { CaseService } from '../../core/services/case.service';
import { ProfileService } from '../../core/services/profile.service';
import { toLoadFailure } from '../../core/utils/api-error';
import { LOADING, LoadState, failed, ready } from '../../core/utils/load-state';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import { ActivityHeatmapComponent } from './activity-heatmap/activity-heatmap.component';
import { CreatedListComponent } from './created-list/created-list.component';
import { SolvedListComponent } from './solved-list/solved-list.component';

/**
 * The account page (/profile, behind authGuard): the logged-in user's own results only, there is no
 * public profile. Two independent loads, each in its own LoadState signal:
 *  - the profile (GET /api/users/me/profile): totals, heatmap and solved cases;
 *  - the cases the user wrote (GET /api/cases/mine).
 * So one failing never hides the other, and each has its own "Try again". The child components only
 * display what they are given. The user is always read from the token by the server, never sent by the page.
 */
@Component({
  selector: 'app-profile',
  imports: [DecimalPipe, AvatarComponent, ActivityHeatmapComponent, CreatedListComponent, SolvedListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss',
})
export class ProfileComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly profileService = inject(ProfileService);
  private readonly caseService = inject(CaseService);

  /** The name that stands for the user: the display name if there is one, else the username. */
  protected shownName(profile: Profile): string {
    return profile.displayName?.trim() || profile.username;
  }

  /** First letter of that name, for the badge when no glyph is chosen. */
  protected initial(profile: Profile): string {
    return initialOf(this.shownName(profile));
  }

  protected readonly profileState = signal<LoadState<Profile>>(LOADING);
  protected readonly createdState = signal<LoadState<CaseFile[]>>(LOADING);

  constructor() {
    this.loadProfile();
    this.loadCreated();
  }

  /** Also used by the profile's "Try again". */
  protected loadProfile(): void {
    this.profileState.set(LOADING);
    this.profileService
      .get()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (profile) => this.profileState.set(ready(profile)),
        error: (err) => this.profileState.set(failed(toLoadFailure(err))),
      });
  }

  /** Also used by the "Cases created" list's "Try again". */
  protected loadCreated(): void {
    this.createdState.set(LOADING);
    this.caseService
      .mine()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cases) => this.createdState.set(ready(cases)),
        error: (err) => this.createdState.set(failed(toLoadFailure(err))),
      });
  }
}
