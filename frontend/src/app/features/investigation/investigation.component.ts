import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CaseFile } from '../../core/models/case-file.model';
import { Evidence } from '../../core/models/evidence.model';
import {
  AccusationRequest,
  AccusationResult,
  FlagRequest,
  FlagResult,
  MAX_ATTEMPTS,
  MyFlags,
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
import { CaseSolvedOverlayComponent } from './case-solved-overlay/case-solved-overlay.component';
import { ContradictionsListComponent } from './contradictions-list/contradictions-list.component';
import { EvidenceViewerComponent } from './evidence-viewer/evidence-viewer.component';
import { InvestigationBoardDialogComponent } from './investigation-board/board-dialog/board-dialog.component';
import { BoardState, emptyBoard } from './investigation-board/board-state';
import { BoardStorageService } from './investigation-board/board-storage.service';
import {
  InvestigationRoomDialogComponent,
  RoomOutcome,
} from './investigation-room-dialog/investigation-room-dialog.component';
import { StatementsPanelComponent } from './statements-panel/statements-panel.component';
import { VerdictPanelComponent } from './verdict-panel/verdict-panel.component';

/** What the accusation desk shows. Decided in one place (`mode`), so the states cannot contradict each other. */
export type DeskMode = 'author' | 'solved' | 'locked' | 'open' | 'unknown';

/** How long the page waits after the last change of the Investigation board before saving it. */
export const BOARD_SAVE_DELAY = 400;

/**
 * The investigation room (/cases/:id/investigate). The route is behind authGuard.
 * Five independent loads (case, suspects, evidence, my-status, my-flags), each in its own LoadState
 * signal, so one failing never hides the others. The page owns the accusation and flag requests and
 * their outcomes; the child components only display things and emit events.
 * A flag only says right or wrong: the real pairs and their explanation never reach the page.
 * Flags are made in the "Investigation room" dialog: the page opens it, sends the request and says
 * what the answer means.
 * The solution is requested only for a case the server says is solved: a right answer fills `verdict`,
 * and after a refresh GET my-solution fills `solutionState`. Both live in memory only, never in storage
 * and never logged.
 * The "Investigation board" is a second dialog, private to the player. The page loads and saves it with
 * BoardStorageService (this browser only); nothing about it is ever sent to the API.
 */
@Component({
  selector: 'app-investigation',
  imports: [
    RouterLink,
    CaseRefPipe,
    StatementsPanelComponent,
    ContradictionsListComponent,
    EvidenceViewerComponent,
    CaseNotesComponent,
    AccusationFormComponent,
    VerdictPanelComponent,
    CaseSolvedOverlayComponent,
    InvestigationRoomDialogComponent,
    InvestigationBoardDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './investigation.component.html',
  styleUrl: './investigation.component.scss',
  // closing or reloading the tab does not destroy the component, so it is listened to as well
  host: { '(window:pagehide)': 'saveBoardNow()' },
})
export class InvestigationComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly caseService = inject(CaseService);
  private readonly suspectService = inject(SuspectService);
  private readonly evidenceService = inject(EvidenceService);
  private readonly investigationService = inject(InvestigationService);
  private readonly boardStorage = inject(BoardStorageService);
  protected readonly auth = inject(AuthService);

  /** Route parameter: /cases/:id/investigate */
  protected readonly id = Number(this.route.snapshot.paramMap.get('id'));
  protected readonly maxAttempts = MAX_ATTEMPTS;

  protected readonly caseState = signal<LoadState<CaseFile>>(LOADING);
  protected readonly suspectsState = signal<LoadState<Suspect[]>>(LOADING);
  protected readonly evidenceState = signal<LoadState<Evidence[]>>(LOADING);
  protected readonly statusState = signal<LoadState<MyStatus>>(LOADING);
  /** The contradictions this player found (correct flags only). Independent of the other loads. */
  protected readonly flagsState = signal<LoadState<MyFlags>>(LOADING);

  // ----- contradiction flags (the "Investigation room" dialog) -----
  /** The player pressed "Investigation room" and has not closed the dialog. */
  private readonly roomOpen = signal(false);
  /** The flag request is running. */
  protected readonly flagSubmitting = signal(false);
  /** What the last "Present" gave. Cleared when the room opens and before each request. */
  protected readonly roomOutcome = signal<RoomOutcome | null>(null);

  // ----- accusation outcome -----
  /** The request is running. */
  protected readonly submitting = signal(false);
  /** The message under the Accuse button (a wrong answer, or a problem with the request). */
  protected readonly notice = signal<AccusationNotice | null>(null);
  /** Set by a correct answer. Null after a refresh: my-status does not carry the explanation. */
  protected readonly verdict = signal<RightAccusation | null>(null);
  /** The celebration overlay. Only a correct answer given on this page turns it on: opening a solved case never does. */
  protected readonly celebrating = signal(false);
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

  protected readonly suspectList = computed(() => {
    const state = this.suspectsState();
    return state.status === 'ready' ? state.data : [];
  });

  /** Flagging is open to a player still working the case. Not for the author, not once solved. */
  protected readonly flaggable = computed(() => this.mode() === 'open' || this.mode() === 'locked');

  /** The room has a button: to present while flagging is open, to read once the case is solved. */
  protected readonly roomOffered = computed(() => this.flaggable() || this.mode() === 'solved');

  /** The dialog is on screen. It goes away by itself if the room stops being offered. */
  protected readonly roomShown = computed(() => this.roomOpen() && this.roomOffered());

  /** Ids of the statements the server confirmed as contradicted: they get the brass marker. */
  protected readonly foundStatementIds = computed<ReadonlySet<number>>(() => {
    const state = this.flagsState();
    return state.status === 'ready' ? new Set(state.data.found.map((pair) => pair.statementId)) : new Set<number>();
  });

  protected readonly wrongFlagsLeft = computed(() => {
    const state = this.flagsState();
    return state.status === 'ready' ? state.data.wrongFlagsLeft : null;
  });

  protected readonly flagsError = computed(() => {
    const state = this.flagsState();
    return state.status === 'error' ? state.failure.message : null;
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

  // ----- Investigation board (private to the player, saved in this browser only) -----
  /** The player pressed "Investigation board" and has not closed the dialog. */
  private readonly boardOpen = signal(false);
  protected readonly board = signal<BoardState>(emptyBoard());
  /** The last save was refused by the browser: the dialog says so. */
  protected readonly boardNotSaved = signal(false);
  /** Whose board is in `board`, or null before the first opening. */
  private boardOwner: string | null = null;
  /** A change that is not saved yet, with the user it belongs to (who may be signed out by then). */
  private pendingBoard: { username: string; board: BoardState } | null = null;
  private saveTimer: ReturnType<typeof setTimeout> | undefined;

  /** On screen under the same condition as its button: it goes away if the room stops being offered. */
  protected readonly boardShown = computed(() => this.boardOpen() && this.roomOffered());

  constructor() {
    this.loadAll();
    // leaving the page must not lose what was typed in the last moment
    this.destroyRef.onDestroy(() => this.saveBoardNow());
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
    this.loadFlags();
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

  /**
   * The route is behind authGuard, so a token exists. A failure only affects the "Contradictions found"
   * section. After a correct flag we reload quietly, so the list does not flash back to "loading", and a
   * quiet reload that fails keeps what is already on screen (the stamp must not disappear).
   */
  protected loadFlags(showLoading = true): void {
    if (showLoading) {
      this.flagsState.set(LOADING);
    }
    this.investigationService
      .myFlags(this.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (flags) => this.flagsState.set(ready(flags)),
        error: (err) => {
          if (showLoading || this.flagsState().status !== 'ready') {
            this.flagsState.set(failed(toLoadFailure(err)));
          }
        },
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

  // ----- Investigation board -----
  /**
   * The saved board is read at the first opening, against the suspects and the evidence that exist
   * now. After that the page keeps it, so a browser that refuses to save does not empty it on close.
   */
  protected openBoard(): void {
    const user = this.auth.currentUser();
    const m = this.material();
    if (user === null || m === null) {
      return;
    }
    if (this.boardOwner !== user.username) {
      this.boardOwner = user.username;
      this.board.set(
        this.boardStorage.load(user.username, this.id, {
          suspectIds: new Set(m.suspects.map((s) => s.id)),
          evidenceIds: new Set(m.evidence.map((e) => e.id)),
        }),
      );
    }
    this.boardOpen.set(true);
  }

  protected closeBoard(): void {
    this.saveBoardNow();
    this.boardOpen.set(false);
  }

  /** Shown at once, saved when the changes pause: typing a note does not write at every key. */
  protected changeBoard(board: BoardState): void {
    this.board.set(board);
    if (this.boardOwner === null) {
      return;
    }
    this.pendingBoard = { username: this.boardOwner, board };
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.saveBoardNow(), BOARD_SAVE_DELAY);
  }

  /** Writes the waiting change, if there is one. Also used when the tab is closed or reloaded. */
  protected saveBoardNow(): void {
    clearTimeout(this.saveTimer);
    if (this.pendingBoard === null) {
      return;
    }
    const { username, board } = this.pendingBoard;
    this.pendingBoard = null;
    this.boardNotSaved.set(!this.boardStorage.save(username, this.id, board));
  }

  // ----- contradiction flags -----
  protected openRoom(): void {
    this.roomOutcome.set(null);
    this.roomOpen.set(true);
  }

  protected closeRoom(): void {
    this.roomOpen.set(false);
  }

  protected flag(request: FlagRequest): void {
    if (this.flagSubmitting()) {
      return;
    }
    this.flagSubmitting.set(true);
    this.roomOutcome.set(null);
    // The count before sending: it is how a pair already tried is recognised (see onFlagAnswer).
    const leftBefore = this.wrongFlagsLeft();
    this.investigationService
      .flag(this.id, request)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => this.onFlagAnswer(request, result, leftBefore),
        error: (err) => this.onFlagError(request, err),
      });
  }

  private onFlagAnswer(request: FlagRequest, result: FlagResult, leftBefore: number | null): void {
    this.flagSubmitting.set(false);
    const { statementId } = request;
    if (result.correct) {
      // Show the pair at once, then ask the server for the list (the reference for the found pairs).
      this.addFound(request, result.wrongFlagsLeft);
      this.roomOutcome.set({ kind: 'broken', statementId, text: 'That story just broke.' });
      this.loadFlags(false);
      return;
    }
    this.flagsState.update((state) =>
      state.status === 'ready' ? ready({ ...state.data, wrongFlagsLeft: result.wrongFlagsLeft }) : state,
    );
    // The server never charges a pair twice: a wrong answer with an unchanged count is a repeat.
    this.roomOutcome.set(
      leftBefore !== null && result.wrongFlagsLeft >= leftBefore
        ? { kind: 'repeat', statementId, text: 'Already tried. No credibility lost.' }
        : { kind: 'wrong', statementId, text: 'That proves nothing. Credibility lost.' },
    );
  }

  /** Adds a confirmed pair to the list, once. */
  private addFound(pair: FlagRequest, wrongFlagsLeft: number): void {
    this.flagsState.update((state) => {
      if (state.status !== 'ready') {
        return state;
      }
      const known = state.data.found.some(
        (found) => found.statementId === pair.statementId && found.evidenceId === pair.evidenceId,
      );
      return ready({ found: known ? state.data.found : [...state.data.found, pair], wrongFlagsLeft });
    });
  }

  private onFlagError(request: FlagRequest, err: unknown): void {
    this.flagSubmitting.set(false);
    const failure = toLoadFailure(err);
    const showError = (text: string) =>
      this.roomOutcome.set({ kind: 'error', statementId: request.statementId, text });
    switch (failure.kind) {
      case 'forbidden': // 403: you wrote this case. Close the room and switch to the author view.
        this.closeRoom();
        this.refusedAsAuthor.set(true);
        break;
      case 'conflict': // 409: solved, or no wrong flags left. Ask the server where we stand.
        showError(failure.message);
        this.loadStatus(false);
        this.loadFlags(false);
        break;
      case 'unauthorized': // 401: the interceptor already signs out and goes to /login
        showError('Your session has expired. Sign in again.');
        break;
      default: // 400 (ids not from this case), API unreachable...
        showError(failure.message);
    }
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
      this.celebrating.set(true);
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
