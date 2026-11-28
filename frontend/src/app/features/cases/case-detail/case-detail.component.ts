import { DatePipe, TitleCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CaseFile } from '../../../core/models/case-file.model';
import { CaseService } from '../../../core/services/case.service';
import { EvidenceService } from '../../../core/services/evidence.service';
import { SuspectService } from '../../../core/services/suspect.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { ConfirmDeleteComponent } from '../../../shared/components/confirm-delete/confirm-delete.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { CaseRefPipe } from '../../../shared/pipes/case-ref.pipe';

@Component({
  selector: 'app-case-detail',
  imports: [RouterLink, DatePipe, TitleCasePipe, CaseRefPipe, StatusBadgeComponent, ConfirmDeleteComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './case-detail.component.html',
  styleUrl: './case-detail.component.scss',
})
export class CaseDetailComponent {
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

  /** Route parameter: /cases/:id */
  private readonly id = Number(this.route.snapshot.paramMap.get('id'));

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
    this.suspectService.loadByCase(this.id).subscribe({ error: (e) => this.error.set(apiErrorMessage(e)) });
    this.evidenceService.loadByCase(this.id).subscribe({ error: (e) => this.error.set(apiErrorMessage(e)) });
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
