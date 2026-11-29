import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CaseFile } from '../../core/models/case-file.model';
import { Evidence } from '../../core/models/evidence.model';
import {
  AccusationRequest,
  AccusationResult,
  MAX_ATTEMPTS,
  MySolution,
  MyStatus,
  RightAccusation,
} from '../../core/models/investigation.model';
import { Suspect } from '../../core/models/suspect.model';
import { AuthService } from '../../core/services/auth.service';
import { CaseService } from '../../core/services/case.service';
import { EvidenceService } from '../../core/services/evidence.service';
import { InvestigationService } from '../../core/services/investigation.service';
import { SuspectService } from '../../core/services/suspect.service';
import { toLoadFailure } from '../../core/utils/api-error';
import { LOADING, LoadState, failed, ready } from '../../core/utils/load-state';
import { CaseRefPipe } from '../../shared/pipes/case-ref.pipe';
import { AccusationFormComponent, AccusationNotice } from './accusation-form/accusation-form.component';
import { CaseNotesComponent } from './case-notes/case-notes.component';
import { EvidenceViewerComponent } from './evidence-viewer/evidence-viewer.component';
import { StatementsPanelComponent } from './statements-panel/statements-panel.component';
import { VerdictPanelComponent } from './verdict-panel/verdict-panel.component';

/** What the accusation desk shows. Decided in one place (`mode`), so the states cannot contradict each other. */
export type DeskMode = 'author' | 'solved' | 'locked' | 'open' | 'unknown';

/**
 * The investigation room (/cases/:id/investigate). The route is behind authGuard.
 * Four independent loads (case, suspects, evidence, my-status), each in its own LoadState
 * signal, so one failing never hides the others. The page owns the accusation request and
 * its outcome; the child components only display things and emit events.
 * The solution is requested only for a case the server says is solved: a right answer fills `verdict`,
 * and after a refresh GET my-solution fills `solutionState`. Both live in memory only, never in storage
 * and never logged.
 */
@Component({
  selector: 'app-investigation',
  imports: [
    RouterLink,
    CaseRefPipe,
    StatementsPanelComponent,
    EvidenceViewerComponent,
    CaseNotesComponent,
    AccusationFormComponent,
    VerdictPanelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './investigation.component.html',
  styleUrl: './investigation.component.scss',
})
export class InvestigationComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly caseService = inject(CaseService);
  private readonly suspectService = inject(SuspectService);
  private readonly evidenceService = inject(EvidenceService);
  private readonly investigationService = inject(InvestigationService);
  protected readonly auth = inject(AuthService);

  /** Route parameter: /cases/:id/investigate */
  protected readonly id = Number(this.route.snapshot.paramMap.get('id'));
  protected readonly maxAttempts = MAX_ATTEMPTS;

  protected readonly caseState = signal<LoadState<CaseFile>>(LOADING);
  protected readonly suspectsState = signal<LoadState<Suspect[]>>(LOADING);
  protected readonly evidenceState = signal<LoadState<Evidence[]>>(LOADING);
  protected readonly statusState = signal<LoadState<MyStatus>>(LOADING);

  // ----- accusation outcome -----
  /** The request is running. */
  protected readonly submitting = signal(false);
  /** The message under the Accuse button (a wrong answer, or a problem with the request). */
  protected readonly notice = signal<AccusationNotice | null>(null);
  /** Set by a correct answer. Null after a refresh: my-status does not carry the explanation. */
  protected readonly verdict = signal<RightAccusation | null>(null);
  /**
   * After a refresh of a solved case the verdict is fetched from my-solution. Null = no request needed.
   * Own loading / error states, so a failing request never hides the rest of the page.
   */
  protected readonly solutionState = signal<LoadState<MySolution> | null>(null);
  /** The server answered 403: the user wrote this case. */
  private readonly refusedAsAuthor = signal(false);

  /** Exhibits the player has opened (by id). */
  protected readonly openIds = signal<ReadonlySet<number>>(new Set());

  /** Reference shown in the breadcrumb, known once the case is loaded. */
  protected readonly caseCode = computed(() => {
    const state = this.caseState();
    return state.status === 'ready' ? state.data.code : null;
  });

  /** The logged-in user wrote this case. Recomputes when the user is restored after a reload. */
  protected readonly isAuthor = computed(() => {
    const state = this.caseState();
    const username = this.auth.currentUser()?.username;
    return state.status === 'ready' && state.data.authorUsername !== null && state.data.authorUsername === username;
  });

  /** The suspects and the evidence once BOTH are loaded, otherwise null. */
  protected readonly material = computed(() => {
    const suspects = this.suspectsState();
    const evidence = this.evidenceState();
    return suspects.status === 'ready' && evidence.status === 'ready'
      ? { suspects: suspects.data, evidence: evidence.data }
      : null;
  });

  protected readonly evidenceList = computed(() => {
    const state = this.evidenceState();
    return state.status === 'ready' ? state.data : [];
  });

  /** What the verdict panel shows: the fresh answer if there is one, else what my-solution returned. */
  protected readonly shownSolution = computed<MySolution | null>(() => {
    const fresh = this.verdict();
    if (fresh !== null) {
      return fresh;
    }
    const loaded = this.solutionState();
    return loaded?.status === 'ready' ? loaded.data : null;
  });

  protected readonly solutionLoading = computed(() => this.solutionState()?.status === 'loading');

  protected readonly solutionError = computed(() => {
    const loaded = this.solutionState();
    return loaded?.status === 'error' ? loaded.failure.message : null;
  });

  protected readonly attemptsUsed = computed(() => {
    const state = this.statusState();
    return state.status === 'ready' ? state.data.attemptsUsed : 0;
  });

  /** One place decides which state the desk is in. */
  protected readonly mode = computed<DeskMode>(() => {
    if (this.isAuthor() || this.refusedAsAuthor()) {
      return 'author';
    }
    const status = this.statusState();
    if (this.verdict() !== null || (status.status === 'ready' && status.data.solved)) {
      return 'solved';
    }
    if (status.status !== 'ready') {
      return 'unknown'; // we do not know yet whether the case is open, solved or locked
    }
    return status.data.locked ? 'locked' : 'open';
  });

  /** The line above the title. "In progress" only while the player can still act on the case. */
  protected readonly stageLabel = computed(() => {
    switch (this.mode()) {
      case 'solved':
        return 'Investigation closed, case solved';
      case 'locked':
        return 'Investigation closed, no attempts left';
      case 'author':
        return 'Your case, closed to you';
      default:
        return 'Investigation in progress';
    }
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

  /** The route is behind authGuard, so a token exists; the interceptor adds it. */
  protected loadStatus(showLoading = true): void {
    // After a 409 we refresh quietly: switching to "loading" would remove the form and lose the selection.
    if (showLoading) {
      this.statusState.set(LOADING);
    }
    this.investigationService
      .myStatus(this.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (status) => {
          this.statusState.set(ready(status));
          // Solved, but no fresh answer in memory (page refresh): ask the server for the verdict.
          if (status.solved && this.verdict() === null && this.solutionState() === null) {
            this.loadSolution();
          }
        },
        error: (err) => this.statusState.set(failed(toLoadFailure(err))),
      });
  }

  /** Also used by the verdict panel's "Try again". The answer lives in memory only. */
  protected loadSolution(): void {
    this.solutionState.set(LOADING);
    this.investigationService
      .mySolution(this.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (solution) => this.solutionState.set(ready(solution)),
        error: (err) => this.solutionState.set(failed(toLoadFailure(err))),
      });
  }

  // ----- exhibits -----
  protected isOpen(evidenceId: number): boolean {
    return this.openIds().has(evidenceId);
  }

  protected toggleExhibit(evidenceId: number): void {
    this.openIds.update((open) => {
      const next = new Set(open);
      if (!next.delete(evidenceId)) {
        next.add(evidenceId);
      }
      return next;
    });
  }

  // ----- accusation -----
  protected accuse(request: AccusationRequest): void {
    if (this.submitting()) {
      return;
    }
    this.submitting.set(true);
    this.notice.set(null);
    this.investigationService
      .accuse(this.id, request)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => this.onAnswer(result),
        error: (err) => this.onAccuseError(err),
      });
  }

  private onAnswer(result: AccusationResult): void {
    this.submitting.set(false);
    if (result.correct) {
      this.verdict.set(result);
      this.applyAttempts(result.attemptsLeft, true, result.pointsEarned);
      return;
    }
    // Only the number of attempts is shown. The server says nothing about which part was wrong.
    this.applyAttempts(result.attemptsLeft, false, null);
    const n = result.attemptsLeft;
    this.notice.set({ kind: 'wrong', text: `Incorrect. ${n} ${n === 1 ? 'attempt' : 'attempts'} left.` });
  }

  private onAccuseError(err: unknown): void {
    this.submitting.set(false);
    const failure = toLoadFailure(err);
    switch (failure.kind) {
      case 'forbidden': // 403: you wrote this case
        this.refusedAsAuthor.set(true);
        break;
      case 'conflict': // 409: already solved, or no attempts left. Ask the server where we stand.
        this.notice.set({ kind: 'error', text: failure.message });
        this.loadStatus(false);
        break;
      case 'unauthorized': // 401: the interceptor already signs out and goes to /login
        this.notice.set({ kind: 'error', text: 'Your session has expired. Sign in again.' });
        break;
      default: // 400 (ids not from this case), API unreachable...
        this.notice.set({ kind: 'error', text: failure.message });
    }
  }

  /** Keeps the header and the form in step with the answer without another request. */
  private applyAttempts(attemptsLeft: number, solved: boolean, pointsEarned: number | null): void {
    this.statusState.update((state) =>
      state.status === 'ready'
        ? ready({
            attemptsUsed: MAX_ATTEMPTS - attemptsLeft,
            attemptsLeft,
            solved,
            locked: !solved && attemptsLeft === 0,
            pointsEarned,
          })
        : state,
    );
  }
}
