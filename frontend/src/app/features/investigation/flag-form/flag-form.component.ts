import { ChangeDetectionStrategy, Component, computed, effect, input, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Evidence } from '../../../core/models/evidence.model';
import { FlagRequest } from '../../../core/models/investigation.model';
import { Statement } from '../../../core/models/suspect.model';

/**
 * The message under the button. A wrong flag is not an error (the request worked), so only
 * kind 'error' (409, 400, network...) is shown in red.
 */
export interface FlagNotice {
  kind: 'wrong' | 'error';
  text: string;
}

/**
 * Reusable: the player picks the evidence item that contradicts ONE statement and sends the pair.
 * It only collects the choice and emits it: the page makes the request and decides what the
 * answer means. It never knows the hidden list, so it cannot tell a right pair from a wrong one.
 */
@Component({
  selector: 'app-flag-form',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './flag-form.component.html',
  styleUrl: './flag-form.component.scss',
})
export class FlagFormComponent {
  /** The sentence being flagged. */
  readonly statement = input.required<Statement>();
  readonly evidence = input.required<Evidence[]>();
  /** True while the request runs: the button is off so the flag cannot be sent twice. */
  readonly submitting = input(false);
  /** Wrong flags the player still has, or null while unknown. */
  readonly wrongFlagsLeft = input<number | null>(null);
  readonly notice = input<FlagNotice | null>(null);

  /** The player pressed "Flag" with an evidence item chosen. */
  readonly flag = output<FlagRequest>();
  /** The player closed the form without sending. */
  readonly cancel = output<void>();

  /**
   * One required select. The empty option has the value null, so `required` rejects it.
   * It sits in a FormGroup because the `(ngSubmit)` event comes from the [formGroup] directive.
   */
  protected readonly form = new FormGroup({
    evidenceId: new FormControl<number | null>(null, Validators.required),
  });
  private readonly chosen = toSignal(this.form.controls.evidenceId.valueChanges, { initialValue: null });

  protected readonly canSubmit = computed(() => !this.submitting() && this.chosen() !== null);

  constructor() {
    // The `submitting` input switches the select off while the request runs.
    effect(() => {
      if (this.submitting()) {
        this.form.disable({ emitEvent: false });
      } else {
        this.form.enable({ emitEvent: false });
      }
    });
  }

  protected submit(): void {
    const evidenceId = this.form.controls.evidenceId.value;
    if (!this.canSubmit() || evidenceId === null) {
      return;
    }
    // The choice is kept after sending, so the player can try another evidence item after a wrong flag.
    this.flag.emit({ statementId: this.statement().id, evidenceId });
  }
}
