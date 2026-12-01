import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Evidence } from '../../../core/models/evidence.model';
import { Solution } from '../../../core/models/solution.model';
import { Suspect } from '../../../core/models/suspect.model';
import { SolutionService } from '../../../core/services/solution.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { FormFieldComponent } from '../../../shared/components/form-field/form-field.component';
import { atLeastOne, notBlank } from '../../../shared/validators/custom-validators';

/**
 * Reusable: the author's solution editor for ONE case. The author picks the culprit and the key
 * evidence, and writes the explanation. It shows what is still missing before players can accuse
 * (the list comes from the server, so the rule lives in one place) and a PLAYABLE stamp when
 * nothing is missing. The server checks every id and the author's rights again on every save.
 */
@Component({
  selector: 'app-solution-editor',
  imports: [ReactiveFormsModule, FormFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './solution-editor.component.html',
  styleUrl: './solution-editor.component.scss',
})
export class SolutionEditorComponent implements OnInit {
  private readonly solutions = inject(SolutionService);

  readonly caseId = input.required<number>();
  readonly suspects = input.required<Suspect[]>();
  readonly evidence = input.required<Evidence[]>();
  /** The author saved a valid solution: the new draft, with its checklist. */
  readonly saved = output<Solution>();

  protected readonly draft = this.solutions.solution;
  protected readonly missing = computed(() => this.draft()?.missing ?? []);
  protected readonly playable = computed(() => this.draft()?.playable ?? false);
  protected readonly hasMaterial = computed(() => this.suspects().length > 0 && this.evidence().length > 0);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly justSaved = signal(false);
  protected readonly error = signal<string | null>(null);

  // Same rules as SolutionRequest on the backend: a culprit, at least one key evidence item,
  // and an explanation that is not blank (at most 4000 characters).
  protected readonly form = new FormGroup({
    culpritSuspectId: new FormControl<number | null>(null, Validators.required),
    // Checkboxes are not one control each: the ticked ids live in one list, checked by atLeastOne.
    keyEvidenceIds: new FormControl<number[]>([], { nonNullable: true, validators: atLeastOne }),
    explanation: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, notBlank, Validators.maxLength(4000)],
    }),
  });
  protected readonly ticked = toSignal(this.form.controls.keyEvidenceIds.valueChanges, {
    initialValue: [] as number[],
  });

  private loaded = false;
  private lastCounts: string | null = null;
  private readonly counts = computed(() => `${this.suspects().length}/${this.evidence().length}`);

  constructor() {
    // Editing the form again hides the "Solution saved." message.
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.justSaved.set(false));

    // The checklist comes from the server. When a suspect or an evidence item is added or deleted on
    // this page, ask again. Only the checklist changes, never the form: nothing the author typed is lost.
    effect(() => {
      const counts = this.counts();
      untracked(() => {
        const changed = this.lastCounts !== null && counts !== this.lastCounts;
        this.lastCounts = counts;
        if (changed && this.loaded) {
          this.solutions.load(this.caseId()).subscribe({ error: (e) => this.error.set(apiErrorMessage(e)) });
        }
      });
    });
  }

  ngOnInit(): void {
    this.solutions.clear();   // the service is a singleton: never show the previous case's draft
    this.solutions.load(this.caseId()).subscribe({
      next: (solution) => {
        this.fill(solution);
        this.loaded = true;
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(apiErrorMessage(e));
        this.loading.set(false);
      },
    });
  }

  protected toggle(id: number): void {
    const control = this.form.controls.keyEvidenceIds;
    const current = control.value;
    control.setValue(current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
    control.markAsTouched();
  }

  protected submit(): void {
    if (this.saving()) {
      return;
    }
    this.form.markAllAsTouched();   // show every error at once
    const value = this.form.getRawValue();
    if (this.form.invalid || value.culpritSuspectId === null) {
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    this.solutions
      .save(this.caseId(), {
        culpritSuspectId: value.culpritSuspectId,
        keyEvidenceIds: value.keyEvidenceIds,
        explanation: value.explanation,   // sent as typed: the server strips the spaces around it
      })
      .subscribe({
        next: (solution) => {
          this.saving.set(false);
          this.justSaved.set(true);
          this.saved.emit(solution);
        },
        error: (e) => {
          this.saving.set(false);
          this.error.set(apiErrorMessage(e));
        },
      });
  }

  /** Puts a saved draft into the form (an empty draft gives an empty form). */
  private fill(solution: Solution): void {
    this.form.setValue({
      culpritSuspectId: solution.culpritSuspectId,
      keyEvidenceIds: solution.keyEvidenceIds,
      explanation: solution.explanation ?? '',
    });
    this.form.markAsPristine();
    this.justSaved.set(false);
  }
}
