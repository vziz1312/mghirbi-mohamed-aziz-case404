import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EvidenceInput } from '../../../core/models/evidence.model';
import { EvidenceService } from '../../../core/services/evidence.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { FormFieldComponent } from '../../../shared/components/form-field/form-field.component';
import { evidenceCode } from '../../../shared/validators/custom-validators';

/** Log evidence in a case (/cases/:caseId/evidence/new) or edit it (/evidence/:id/edit). */
@Component({
  selector: 'app-evidence-form',
  imports: [ReactiveFormsModule, RouterLink, FormFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './evidence-form.component.html',
  styleUrl: './evidence-form.component.scss',
})
export class EvidenceFormComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly evidenceService = inject(EvidenceService);

  private readonly evidenceId = this.route.snapshot.paramMap.has('id')
    ? Number(this.route.snapshot.paramMap.get('id'))
    : null;

  protected readonly caseId = signal<number | null>(
    this.route.snapshot.paramMap.has('caseId') ? Number(this.route.snapshot.paramMap.get('caseId')) : null,
  );

  protected readonly isEdit = this.evidenceId !== null;
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.group({
    code: ['', [Validators.required, evidenceCode]],
    name: ['', [Validators.required, Validators.maxLength(120)]],
    description: ['', Validators.maxLength(4000)],
    forensicFindings: ['', Validators.maxLength(4000)],
  });

  constructor() {
    if (this.evidenceId !== null) {
      this.evidenceService.get(this.evidenceId).subscribe({
        next: (e) => {
          this.caseId.set(e.caseId);
          this.form.patchValue({
            code: e.code,
            name: e.name,
            description: e.description ?? '',
            forensicFindings: e.forensicFindings ?? '',
          });
        },
        error: (err) => this.error.set(apiErrorMessage(err)),
      });
    }
  }

  protected submit(): void {
    const caseId = this.caseId();
    if (this.form.invalid || caseId === null) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set(null);

    const value = this.form.getRawValue();
    const input: EvidenceInput = {
      caseId,
      code: value.code,
      name: value.name,
      description: value.description || null,
      forensicFindings: value.forensicFindings || null,
    };

    const request =
      this.evidenceId === null
        ? this.evidenceService.create(input)
        : this.evidenceService.update(this.evidenceId, input);

    request.subscribe({
      next: () => this.router.navigate(['/cases', caseId, 'manage']),
      error: (err) => {
        this.error.set(apiErrorMessage(err));
        this.saving.set(false);
      },
    });
  }
}
