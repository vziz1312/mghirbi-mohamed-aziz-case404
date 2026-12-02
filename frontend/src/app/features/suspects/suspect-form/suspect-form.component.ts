import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SuspectInput } from '../../../core/models/suspect.model';
import { SuspectService } from '../../../core/services/suspect.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { FormFieldComponent } from '../../../shared/components/form-field/form-field.component';

/** Add a suspect to a case (/cases/:caseId/suspects/new) or edit one (/suspects/:id/edit). */
@Component({
  selector: 'app-suspect-form',
  imports: [ReactiveFormsModule, RouterLink, FormFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './suspect-form.component.html',
  styleUrl: './suspect-form.component.scss',
})
export class SuspectFormComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly suspectService = inject(SuspectService);

  private readonly suspectId = this.route.snapshot.paramMap.has('id')
    ? Number(this.route.snapshot.paramMap.get('id'))
    : null;

  /** Known right away when adding; learned from the loaded suspect when editing. */
  protected readonly caseId = signal<number | null>(
    this.route.snapshot.paramMap.has('caseId') ? Number(this.route.snapshot.paramMap.get('caseId')) : null,
  );

  protected readonly isEdit = this.suspectId !== null;
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    role: ['', [Validators.required, Validators.maxLength(100)]],
    age: this.fb.control<number | null>(null, [Validators.min(0), Validators.max(120)]),
    connection: ['', Validators.maxLength(300)],
    description: ['', Validators.maxLength(4000)],
    statement: ['', Validators.maxLength(4000)],
  });

  constructor() {
    if (this.suspectId !== null) {
      this.suspectService.get(this.suspectId).subscribe({
        next: (s) => {
          this.caseId.set(s.caseId);
          this.form.patchValue({
            name: s.name,
            role: s.role,
            age: s.age,
            connection: s.connection ?? '',
            description: s.description ?? '',
            // One line per row: the rows are the truth (case 001 keeps its sentences). A suspect that has
            // text but no rows yet (made before rows existed) falls back to its text.
            statement: s.statements.length > 0 ? s.statements.map((x) => x.text).join('\n') : (s.statement ?? ''),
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
    const input: SuspectInput = {
      caseId,
      name: value.name,
      role: value.role,
      age: value.age,
      connection: value.connection || null,
      description: value.description || null,
      // Sent as typed: '' clears the testimony, so it must not become null (null means "leave it alone")
      statement: value.statement,
    };

    const request =
      this.suspectId === null
        ? this.suspectService.create(input)
        : this.suspectService.update(this.suspectId, input);

    request.subscribe({
      next: () => this.router.navigate(['/cases', caseId, 'manage']),
      error: (err) => {
        this.error.set(apiErrorMessage(err));
        this.saving.set(false);
      },
    });
  }
}
