import { ChangeDetectionStrategy, Component, computed, effect, input, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Difficulty } from '../../../core/models/case-file.model';
import { Evidence } from '../../../core/models/evidence.model';
import { AccusationRequest, pointsIfRight } from '../../../core/models/investigation.model';
import { Suspect } from '../../../core/models/suspect.model';
import { atLeastOne } from '../../../shared/validators/custom-validators';

/** A short message shown under the button: a wrong answer, or a problem with the request. */
export interface AccusationNotice {
  kind: 'wrong' | 'error';
  text: string;
}

/**
 * Reusable: pick ONE suspect (radio) and the evidence that proves it (checkboxes).
 * It only collects the choice and emits it: the page makes the request and decides what
 * happened. It never knows the solution, so it cannot say which part of an answer is wrong.
 */
@Component({
  selector: 'app-accusation-form',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './accusation-form.component.html',
  styleUrl: './accusation-form.component.scss',
})
export class AccusationFormComponent {
  readonly suspects = input.required<Suspect[]>();
  readonly evidence = input.required<Evidence[]>();
  readonly difficulty = input.required<Difficulty>();
  /** Attempts already used, to show what a right answer would earn now. */
  readonly attemptsUsed = input(0);
  /** True while the request runs: the button is off so the answer cannot be sent twice. */
  readonly submitting = input(false);
  /** True when the player may not accuse (locked): every field and the button are off. */
  readonly disabled = input(false);
  readonly notice = input<AccusationNotice | null>(null);

  /** The player pressed "Accuse" with a valid choice. */
  readonly accuse = output<AccusationRequest>();

  protected readonly form = new FormGroup({
    suspectId: new FormControl<number | null>(null, Validators.required),
    // Checkboxes are not one control each: the ticked ids live in one list, checked by atLeastOne.
    evidenceIds: new FormControl<number[]>([], { nonNullable: true, validators: atLeastOne }),
  });

  private readonly suspectId = toSignal(this.form.controls.suspectId.valueChanges, { initialValue: null });
  protected readonly ticked = toSignal(this.form.controls.evidenceIds.valueChanges, { initialValue: [] as number[] });

  protected readonly points = computed(() => pointsIfRight(this.difficulty(), this.attemptsUsed()));
  protected readonly canSubmit = computed(
    () => !this.disabled() && !this.submitting() && this.suspectId() !== null && this.ticked().length > 0,
  );

  constructor() {
    // The `disabled` input switches the whole form on or off.
    effect(() => {
      if (this.disabled()) {
        this.form.disable({ emitEvent: false });
      } else {
        this.form.enable({ emitEvent: false });
      }
    });
  }

  protected toggle(id: number): void {
    const control = this.form.controls.evidenceIds;
    const current = control.value;
    control.setValue(current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
    control.markAsTouched();
  }

  protected submit(): void {
    const suspectId = this.form.controls.suspectId.value;
    if (!this.canSubmit() || this.form.invalid || suspectId === null) {
      return;
    }
    // The selection is kept after sending, so the player can adjust it after a wrong answer.
    this.accuse.emit({ suspectId, evidenceIds: this.form.controls.evidenceIds.value });
  }
}
