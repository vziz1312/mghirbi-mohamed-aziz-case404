import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CaseFile } from '../../../core/models/case-file.model';
import { Evidence } from '../../../core/models/evidence.model';
import { MyStatus } from '../../../core/models/investigation.model';
import { Suspect } from '../../../core/models/suspect.model';
import { AuthService } from '../../../core/services/auth.service';
import { CaseService } from '../../../core/services/case.service';
import { EvidenceService } from '../../../core/services/evidence.service';
import { InvestigationService } from '../../../core/services/investigation.service';
import { SuspectService } from '../../../core/services/suspect.service';
import { toLoadFailure } from '../../../core/utils/api-error';
import { LOADING, LoadState, failed, ready } from '../../../core/utils/load-state';
import { DifficultyTagComponent } from '../../../shared/components/difficulty-tag/difficulty-tag.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { CaseRefPipe } from '../../../shared/pipes/case-ref.pipe';
import { ProgressPanelComponent } from '../progress-panel/progress-panel.component';

/**
 * The case file a player reads before investigating (/cases/:id).
 * Four independent loads (case, suspects, evidence, my-status), each kept in its own
 * LoadState signal, so one failing never hides the others. Nothing secret is ever requested.
 * Editing and deleting live on the manager page (/cases/:id/manage).
 */
@Component({
  selector: 'app-case-detail',
  imports: [
    RouterLink,
    DatePipe,
    CaseRefPipe,
    StatusBadgeComponent,
    DifficultyTagComponent,
    ProgressPanelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './case-detail.component.html',
  styleUrl: './case-detail.component.scss',
})
export class CaseDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly caseService = inject(CaseService);
  private readonly suspectService = inject(SuspectService);
  private readonly evidenceService = inject(EvidenceService);
  private readonly investigationService = inject(InvestigationService);
  protected readonly auth = inject(AuthService);

  /** Route parameter: /cases/:id */
  protected readonly id = Number(this.route.snapshot.paramMap.get('id'));

  protected readonly caseState = signal<LoadState<CaseFile>>(LOADING);
  protected readonly suspectsState = signal<LoadState<Suspect[]>>(LOADING);
  protected readonly evidenceState = signal<LoadState<Evidence[]>>(LOADING);
  protected readonly statusState = signal<LoadState<MyStatus>>(LOADING);

  /** Reference shown in the breadcrumb, known once the case is loaded. */
  protected readonly crumbCode = computed(() => {
    const state = this.caseState();
    return state.status === 'ready' ? state.data.code : null;
  });

  /** The logged-in user wrote this case. Recomputes when the user is restored after a reload. */
  protected readonly isAuthor = computed(() => {
    const state = this.caseState();
    const username = this.auth.currentUser()?.username;
    return state.status === 'ready' && state.data.authorUsername !== null && state.data.authorUsername === username;
  });

  /** The author or an ADMIN may open the manager page. The server still checks on every change. */
  protected readonly canManage = computed(() => {
    const state = this.caseState();
    return state.status === 'ready' && this.auth.canModify(state.data);
  });

  /** False only once we know the case has no suspect or no evidence to look at. */
  protected readonly hasMaterial = computed(() => {
    const suspects = this.suspectsState();
    const evidence = this.evidenceState();
    const noSuspects = suspects.status === 'ready' && suspects.data.length === 0;
    const noEvidence = evidence.status === 'ready' && evidence.data.length === 0;
    return !noSuspects && !noEvidence;
  });

  constructor() {
    this.loadAll();
  }

  /** Also used by the page-level "Try again" button. */
  protected loadAll(): void {
    if (!Number.isInteger(this.id) || this.id < 1) {
      this.caseState.set(failed({ kind: 'not-found', message: 'No case file with this number.' }));
      return;
    }
    this.loadCase();
    this.loadSuspects();
    this.loadEvidence();
    this.loadStatus();
  }

  protected loadCase(): void {
    this.caseState.set(LOADING);
    this.caseService
      .get(this.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (c) => this.caseState.set(ready(c)),
        error: (err) => this.caseState.set(failed(toLoadFailure(err))),
      });
  }

  protected loadSuspects(): void {
    this.suspectsState.set(LOADING);
    this.suspectService
      .loadByCase(this.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => this.suspectsState.set(ready(list)),
        error: (err) => this.suspectsState.set(failed(toLoadFailure(err))),
      });
  }

  protected loadEvidence(): void {
    this.evidenceState.set(LOADING);
    this.evidenceService
      .loadByCase(this.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => this.evidenceState.set(ready(list)),
        error: (err) => this.evidenceState.set(failed(toLoadFailure(err))),
      });
  }

  /** Only for a logged-in user: the endpoint needs a token. */
  protected loadStatus(): void {
    if (!this.auth.isLoggedIn()) {
      return;
    }
    this.statusState.set(LOADING);
    this.investigationService
      .myStatus(this.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (status) => this.statusState.set(ready(status)),
        error: (err) => this.statusState.set(failed(toLoadFailure(err))),
      });
  }
}
