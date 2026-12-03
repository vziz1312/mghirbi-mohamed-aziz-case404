import { ChangeDetectionStrategy, Component, Signal, computed, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  Observable,
  Subject,
  catchError,
  combineLatest,
  map,
  of,
  startWith,
  switchMap,
} from 'rxjs';
import { CaseFile } from '../../core/models/case-file.model';
import { AuthService } from '../../core/services/auth.service';
import { CaseService } from '../../core/services/case.service';
import { ProfileService } from '../../core/services/profile.service';
import { toLoadFailure } from '../../core/utils/api-error';
import { utcToday } from '../../core/utils/heatmap';
import { LOADING, LoadState, failed, ready } from '../../core/utils/load-state';
import { ActivityHeatmapComponent } from '../profile/activity-heatmap/activity-heatmap.component';
import { CreatedListComponent } from '../profile/created-list/created-list.component';
import { SolvedListComponent } from '../profile/solved-list/solved-list.component';
import {
  CLOCK,
  casesOpenToPlay,
  firstUnsolved,
  solvedInLastSevenDays,
  weekdayName,
} from './dashboard-data';
import { DashboardHeroComponent } from './dashboard-hero/dashboard-hero.component';
import { DashboardStatsComponent, Stat } from './dashboard-stats/dashboard-stats.component';
import { UnsolvedCasesComponent } from './unsolved-cases/unsolved-cases.component';

/** How many solved cases the dashboard shows. The profile page has them all. */
const RECENT_SOLVES = 4;

/**
 * The Overview page (/dashboard, public). This is the only component of the page that talks to services;
 * the pieces below it just display what they are given. Three independent requests, each with its own
 * loading, error and retry:
 *  - every case (GET /api/cases), for everyone;
 *  - the profile (GET /api/users/me/profile) and the user's own cases (GET /api/cases/mine), signed in only.
 */
@Component({
  selector: 'app-dashboard',
  imports: [
    RouterLink,
    ActivityHeatmapComponent,
    CreatedListComponent,
    SolvedListComponent,
    DashboardHeroComponent,
    DashboardStatsComponent,
    UnsolvedCasesComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  private readonly auth = inject(AuthService);
  private readonly profileService = inject(ProfileService);
  protected readonly caseService = inject(CaseService);

  /** Read once from the injected clock, so a test can fix the date. */
  private readonly now = inject(CLOCK)();
  protected readonly weekday = weekdayName(this.now);
  /** The UTC day given to the heatmap and the solved list. */
  protected readonly today = utcToday(this.now);

  protected readonly signedIn = this.auth.isLoggedIn;

  /**
   * The token to load personal data with, or null: signed out, or a stored token still being checked.
   * Waiting for the check means an expired token never sends a visitor of this public page to /login.
   */
  private readonly session$ = toObservable(
    computed(() => (this.auth.restoring() ? null : this.auth.token())),
  );
  private readonly profileRetry = new Subject<void>();
  private readonly mineRetry = new Subject<void>();

  protected readonly profileState = this.loadPerSession(
    () => this.profileService.get(),
    this.profileRetry,
  );
  protected readonly createdState = this.loadPerSession(
    () => this.caseService.mine(),
    this.mineRetry,
  );

  /** The loaded profile, or null while loading, after a failure and when signed out. */
  protected readonly profile = computed(() => {
    const state = this.profileState();
    return state.status === 'ready' ? state.data : null;
  });

  /** True only when the profile shows that this user already solved or wrote something. */
  protected readonly returning = computed(() => {
    const profile = this.profile();
    return profile !== null && profile.solvedCount + profile.createdCount > 0;
  });

  protected readonly personalStats = computed<Stat[]>(() => {
    const profile = this.profile();
    return [
      { label: 'Cases solved', value: profile?.solvedCount ?? null },
      {
        label: 'Last 7 days',
        value: profile ? solvedInLastSevenDays(profile.activity, this.now) : null,
        note: 'cases solved',
      },
      { label: 'Points', value: profile?.totalPoints ?? null },
      { label: 'Cases written', value: profile?.createdCount ?? null },
    ];
  });

  /** The figures of the whole archive, for a signed-out visitor. */
  protected readonly archiveStats = computed<Stat[]>(() => {
    const known = !this.caseService.loading();
    return [
      { label: 'Cases on file', value: known ? this.caseService.totalCases() : null },
      { label: 'Still active', value: known ? this.caseService.openCases() : null },
      { label: 'Suspects', value: known ? this.caseService.totalSuspects() : null },
      { label: 'Evidence items', value: known ? this.caseService.totalEvidence() : null },
    ];
  });

  protected readonly recent = computed(() => this.profile()?.solved.slice(0, RECENT_SOLVES) ?? []);

  protected readonly openToPlay = computed(() =>
    casesOpenToPlay(this.caseService.cases(), this.profile()?.username ?? null),
  );

  /**
   * The cases to suggest, or null when we cannot know them: signed in without a profile we do not know
   * what is solved, so no case may be shown as unsolved.
   */
  protected readonly suggestions = computed<CaseFile[] | null>(() => {
    const profile = this.profile();
    if (this.signedIn() && profile === null) {
      return null;
    }
    return firstUnsolved(this.openToPlay(), new Set(profile?.solved.map((s) => s.caseId)));
  });

  constructor() {
    this.caseService.load();
  }

  protected retryCases(): void {
    this.caseService.load();
  }

  protected retryProfile(): void {
    this.profileRetry.next();
  }

  protected retryCreated(): void {
    this.mineRetry.next();
  }

  /**
   * Runs `request` when a user is signed in, again when the user changes and on each retry.
   * switchMap drops the older request, so one user never sees another's answer.
   */
  private loadPerSession<T>(
    request: () => Observable<T>,
    retry: Subject<void>,
  ): Signal<LoadState<T>> {
    const state$ = combineLatest([this.session$, retry.pipe(startWith(undefined))]).pipe(
      switchMap(([token]): Observable<LoadState<T>> =>
        token === null
          ? of(LOADING)
          : request().pipe(
              map((data) => ready(data)),
              catchError((err) => of(failed(toLoadFailure(err)))),
              startWith(LOADING),
            ),
      ),
    );
    return toSignal(state$, { initialValue: LOADING });
  }
}
