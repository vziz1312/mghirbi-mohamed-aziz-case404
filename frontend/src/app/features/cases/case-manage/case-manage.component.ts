import { DatePipe, TitleCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CaseFile } from '../../../core/models/case-file.model';
import { CaseService } from '../../../core/services/case.service';
import { EvidenceService } from '../../../core/services/evidence.service';
import { SolutionService } from '../../../core/services/solution.service';
import { SuspectService } from '../../../core/services/suspect.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { ConfirmDeleteComponent } from '../../../shared/components/confirm-delete/confirm-delete.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { CaseRefPipe } from '../../../shared/pipes/case-ref.pipe';
import { ContradictionEditorComponent } from '../contradiction-editor/contradiction-editor.component';
import { PlayableChecklistComponent } from '../playable-checklist/playable-checklist.component';
import { SolutionEditorComponent } from '../solution-editor/solution-editor.component';

/**
 * The manager page of a case (/cases/:id/manage): edit and delete the case,
 * add, edit and delete its suspects and evidence, write its solution and link
 * the evidence that contradicts a statement. The public
 * case file that players read is CaseDetailComponent at /cases/:id.
 */
@Component({
  selector: 'app-case-manage',
  imports: [
    RouterLink,
    DatePipe,
    TitleCasePipe,
    CaseRefPipe,
    StatusBadgeComponent,
    ConfirmDeleteComponent,
    SolutionEditorComponent,
    ContradictionEditorComponent,
    PlayableChecklistComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './case-manage.component.html',
  styleUrl: './case-manage.component.scss',
})
export class CaseManageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly caseService = inject(CaseService);
  private readonly suspectService = inject(SuspectService);
  private readonly evidenceService = inject(EvidenceService);

  protected readonly caseFile = signal<CaseFile | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  // Read straight from the services' signals
  protected readonly suspects = this.suspectService.suspects;
  protected readonly evidence = this.evidenceService.evidence;

  /** Route parameter: /cases/:id/manage */
  protected readonly id =Number(this.route.snapshot.paramMap.get('id'));

  // ----- what the playable checklist shows, from data this page already loads -----

  // The list services are singletons: until THIS page's request has answered, they may still hold
  // the previous case's items, so the counts stay unknown (null).
  private readonly suspectsLoaded = signal(false);
  private readonly evidenceLoaded = signal(false);
  protected readonly suspectCount = computed(() => (this.suspectsLoaded() ? this.suspects().length : null));
  protected readonly evidenceCount = computed(() => (this.evidenceLoaded() ? this.evidence().length : null));

  // The draft the solution editor loads and saves (it clears it first, so it is never another case's)
  private readonly solutionDraft = inject(SolutionService).solution;
  protected readonly solutionSaved = computed(() => {
    const draft = this.solutionDraft();
    return draft === null ? null : draft.culpritSuspectId !== null;
  });
  /** The draft's flag is asked again after each change, so it is fresher than the case loaded on opening. */
  protected readonly playable = computed(() => this.solutionDraft()?.playable ?? this.caseFile()?.playable ?? false);

  constructor() {
    this.caseService.get(this.id).subscribe({
      next: (c) => {
        this.caseFile.set(c);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(apiErrorMessage(err));
        this.loading.set(false);
      },
    });
    this.suspectService.loadByCase(this.id).subscribe({
      next: () => this.suspectsLoaded.set(true),
      error: (e) => this.error.set(apiErrorMessage(e)),
    });
    this.evidenceService.loadByCase(this.id).subscribe({
      next: () => this.evidenceLoaded.set(true),
      error: (e) => this.error.set(apiErrorMessage(e)),
    });
  }

  protected deleteCase(): void {
    this.caseService.delete(this.id).subscribe({
      next: () => this.router.navigate(['/cases']),
      error: (err) => this.error.set(apiErrorMessage(err)),
    });
  }

  protected deleteSuspect(id: number): void {
    this.suspectService.delete(id).subscribe({ error: (e) => this.error.set(apiErrorMessage(e)) });
  }

  protected deleteEvidence(id: number): void {
    this.evidenceService.delete(id).subscribe({ error: (e) => this.error.set(apiErrorMessage(e)) });
  }
}
