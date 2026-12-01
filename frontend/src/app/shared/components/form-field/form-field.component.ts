import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { AbstractControl, Validators } from '@angular/forms';

/**
 * Reusable form row: label + the input you project inside + the error message.
 *
 *   <app-form-field label="Title" [control]="form.controls.title">
 *     <input formControlName="title" />
 *   </app-form-field>
 */
@Component({
  selector: 'app-form-field',
  // Default (not OnPush): the error text depends on the control's touched/invalid
  // state, which changes without any @Input changing.
  changeDetection: ChangeDetectionStrategy.Default,
  template: `
    <label class="field">
      <span class="label">{{ label }}@if (required) { <span class="req"> *</span> }</span>
      <ng-content />
      @if (message; as text) {
        <span class="error" role="alert">{{ text }}</span>
      } @else if (hint) {
        <span class="hint">{{ hint }}</span>
      }
    </label>
  `,
  styles: `
    .field { display: flex; flex-direction: column; gap: 0.4rem; }
    .req { color: var(--stamp-text); }
    .hint { font-size: 0.82rem; color: var(--paper-faint); }
    .error { font-size: 0.82rem; color: var(--stamp-text); }
  `,
})
export class FormFieldComponent {
  @Input({ required: true }) label!: string;
  @Input({ required: true }) control!: AbstractControl;
  @Input() hint = '';

  protected get required(): boolean {
    return this.control.hasValidator(Validators.required);
  }

  /** The first error to show, only once the user has touched the field. */
  protected get message(): string | null {
    const errors = this.control.errors;
    if (!errors || !(this.control.touched || this.control.dirty)) {
      return null;
    }
    if (errors['required'] || errors['blank']) return 'This field is required.';
    if (errors['minlength']) return `At least ${errors['minlength'].requiredLength} characters.`;
    if (errors['maxlength']) return `At most ${errors['maxlength'].requiredLength} characters.`;
    if (errors['email']) return 'Enter a valid email address.';
    if (errors['usernameChars']) return 'Letters, digits, dots, dashes and underscores only.';
    if (errors['displayNameChars']) return 'No control or invisible characters.';
    if (errors['min']) return `Must be at least ${errors['min'].min}.`;
    if (errors['max']) return `Must be at most ${errors['max'].max}.`;
    if (errors['caseCode']) return 'Exactly 3 digits, for example 001.';
    if (errors['evidenceCode']) return 'Letter E followed by 2 digits, for example E01.';
    if (errors['futureDate']) return 'The date cannot be in the future.';
    return 'Invalid value.';
  }
}

