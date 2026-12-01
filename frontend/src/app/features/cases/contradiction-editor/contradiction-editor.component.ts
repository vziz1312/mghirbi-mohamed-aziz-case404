import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ContradictionPair } from '../../../core/models/contradiction.model';
import { Evidence } from '../../../core/models/evidence.model';
import { Suspect } from '../../../core/models/suspect.model';
import { ContradictionService } from '../../../core/services/contradiction.service';
import { apiErrorMessage } from '../../../core/utils/api-error';
import { FormFieldComponent } from '../../../shared/components/form-field/form-field.component';

/** A saved pair with the words to display, found from the suspects and the evidence on the page. */
interface PairRow {
  pair: ContradictionPair;
  suspectName: string | null;
  text: string | null;
  code: string | null;
  evidenceName: string | null;
}

/**
 * Reusable: the author's contradiction editor for ONE case. The author picks a sentence a suspect said and
 * the evidence item that contradicts it. Players flag these pairs while investigating, but a case without
 * any pair is still playable. Every add or remove saves the WHOLE list (the server replaces it), and the
 * server checks the author's rights and that every id belongs to this case again on each save.
 * The sentence shown is always the current one: if the author rewrites a sentence the pair follows it.
 */
@Component({
  selector: 'app-contradiction-editor',
  imports: [ReactiveFormsModule, FormFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './contradiction-editor.component.html',
  styleUrl: './contradiction-editor.component.scss',
})
export class ContradictionEditorComponent implements OnInit {
  private readonly contradictions = inject(ContradictionService);

  readonly caseId = input.required<number>();
  readonly suspects = input.required<Suspect[]>();
  readonly evidence = input.required<Evidence[]>();

  protected readonly pairs = this.contradictions.pairs;

  /** Suspects that said at least one sentence: one group of the "sentence" select each. */
  protected readonly speakers = computed(() => this.suspects().filter((s) => s.statements.length > 0));
  protected readonly hasMaterial = computed(() => this.speakers().length > 0 && this.evidence().length > 0);

  protected readonly rows = computed<PairRow[]>(() => {
    const sentences = new Map(
      this.suspects().flatMap((s) => s.statements.map((st) => [st.id, { suspect: s.name, text: st.text }] as const)),
    );
    const exhibits = new Map(this.evidence().map((e) => [e.id, e]));
    return (this.pairs() ?? []).map((pair) => ({
      pair,
      suspectName: sentences.get(pair.statementId)?.suspect ?? null,
      text: sentences.get(pair.statementId)?.text ?? null,
      code: exhibits.get(pair.evidenceId)?.code ?? null,
      evidenceName: exhibits.get(pair.evidenceId)?.name ?? null,
    }));
  });

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly justSaved = signal(false);
  protected readonly error = signal<string | null>(null);

  // Both choices are required, like the NotNull of ContradictionPair on the backend.
  protected readonly form = new FormGroup({
    statementId: new FormControl<number | null>(null, Validators.required),
    evidenceId: new FormControl<number | null>(null, Validators.required),
  });

  private loaded = false;
  private lastMaterial: string | null = null;
  /** Changes when a sentence or an evidence item is added or removed on this page. */
  private readonly material = computed(
    () =>
      this.suspects().flatMap((s) => s.statements.map((st) => st.id)).join(',') +
      '|' +
      this.evidence().map((e) => e.id).join(','),
  );

  constructor() {
    // Choosing something else hides "Saved." and an old message.
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.justSaved.set(false));

    // Deleting a sentence or an evidence item also deletes the pairs that used it (on the server), so ask
    // for the list again. Only the list changes, never what the author picked in the two selects.
    effect(() => {
      const material = this.material();
      untracked(() => {
        const changed = this.lastMaterial !== null && material !== this.lastMaterial;
        this.lastMaterial = material;
        if (changed && this.loaded) {
          this.contradictions.load(this.caseId()).subscribe({ error: (e) => this.error.set(apiErrorMessage(e)) });
        }
      });
    });
  }

  ngOnInit(): void {
    this.contradictions.clear();   // the service is a singleton: never show the previous case's pairs
    this.contradictions.load(this.caseId()).subscribe({
      next: () => {
        this.loaded = true;
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(apiErrorMessage(e));
        this.loading.set(false);
      },
    });
  }

  protected add(): void {
    if (this.saving()) {
      return;
    }
    this.form.markAllAsTouched();   // show both errors at once
    const { statementId, evidenceId } = this.form.getRawValue();
    if (this.form.invalid || statementId === null || evidenceId === null) {
      return;
    }
    const current = this.pairs() ?? [];
    // Same rule as the server (a pair may be listed once): say it here instead of sending a request that fails
    if (current.some((p) => p.statementId === statementId && p.evidenceId === evidenceId)) {
      this.error.set('This pair is already listed.');
      return;
    }
    this.persist([...current, { statementId, evidenceId }], () => this.form.reset());
  }

  protected remove(pair: ContradictionPair): void {
    if (this.saving()) {
      return;
    }
    const current = this.pairs() ?? [];
    this.persist(
      current.filter((p) => !(p.statementId === pair.statementId && p.evidenceId === pair.evidenceId)),
    );
  }

  /** Saves the whole list. On a refusal the list on screen stays the saved one and the message is shown. */
  private persist(next: ContradictionPair[], afterSave?: () => void): void {
    this.saving.set(true);
    this.error.set(null);
    this.contradictions.save(this.caseId(), next).subscribe({
      next: () => {
        this.saving.set(false);
        afterSave?.();             // resetting the form first, so its change does not hide the message below
        this.justSaved.set(true);
      },
      error: (e) => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e));
      },
    });
  }
}
