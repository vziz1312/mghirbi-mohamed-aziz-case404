import { TitleCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  CASE_STATUSES,
  CaseInput,
  DIFFICULTIES,
} from '../../../core/models/case-file.model';
import { CaseService } from '../../../core/services/case.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { FormFieldComponent } from '../../../shared/components/form-field/form-field.component';
import { StatusLabelPipe } from '../../../shared/pipes/status-label.pipe';
import { caseCode, notFutureDate } from '../../../shared/validators/custom-validators';

/** One form for both "open a new case" (/cases/new) and "edit" (/cases/:id/edit). */
@Component({
  selector: 'app-case-form',
  imports: [ReactiveFormsModule, RouterLink, TitleCasePipe, StatusLabelPipe, FormFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './case-form.component.html',
  styleUrl: './case-form.component.scss',
})
export class CaseFormComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly caseService = inject(CaseService);

  protected readonly statuses = CASE_STATUSES;
  protected readonly difficulties = DIFFICULTIES;

  /** Present only when editing. */
  private readonly id: number | null = this.route.snapshot.paramMap.has('id')
    ? Number(this.route.snapshot.paramMap.get('id'))
    : null;

  protected readonly isEdit = this.id !== null;
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.group({
    code: ['', [Validators.required, caseCode]],
    title: ['', [Validators.required, Validators.maxLength(120)]],
    category: ['', [Validators.required, Validators.maxLength(60)]],
    difficulty: this.fb.control<CaseInput['difficulty']>('MEDIUM', Validators.required),
    status: this.fb.control<CaseInput['status']>('OPEN', Validators.required),
    location: ['', [Validators.required, Validators.maxLength(120)]],
    incidentDate: ['', [Validators.required, notFutureDate]],
    victimName: ['', [Validators.required, Validators.maxLength(120)]],
    description: ['', Validators.maxLength(4000)],
  });

  constructor() {
    if (this.id !== null) {
      this.caseService.get(this.id).subscribe({
        next: (c) => this.form.patchValue({ ...c, description: c.description ?? '' }),
        error: (err) => this.error.set(apiErrorMessage(err)),
      });
    }
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set(null);

    const input: CaseInput = this.form.getRawValue();
    const request =
      this.id === null ? this.caseService.create(input) : this.caseService.update(this.id, input);

    request.subscribe({
      next: (saved) => this.router.navigate(['/cases', saved.id, 'manage']),
      error: (err) => {
        this.error.set(apiErrorMessage(err));
        this.saving.set(false);
      },
    });
  }
}
