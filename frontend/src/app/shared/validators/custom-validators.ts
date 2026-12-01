import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** The date must not be in the future (an incident cannot happen tomorrow). */
export const notFutureDate: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value as string;
  if (!value) {
    return null; // let `required` deal with empty values
  }
  const today = new Date().toISOString().slice(0, 10); // "YYYY-MM-DD"
  return value > today ? { futureDate: true } : null;
};

/** Exhibit tags look like E01, E12... */
export const evidenceCode: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value as string;
  if (!value) {
    return null;
  }
  return /^E\d{2}$/.test(value) ? null : { evidenceCode: true };
};

/**
 * Not empty and not only spaces. Mirrors the backend @NotBlank, which Validators.required
 * does not: "        " (8 spaces) passes `required` but the API would answer 400.
 */
export const notBlank: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value as string;
  if (!value) {
    return null; // let `required` deal with empty values
  }
  return value.trim().length > 0 ? null : { blank: true };
};

/** Same pattern as the backend @Pattern on RegisterRequest.username. */
export const usernameChars: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value as string;
  if (!value) {
    return null;
  }
  return /^[A-Za-z0-9._-]+$/.test(value) ? null : { usernameChars: true };
};

/**
 * Same rule as the backend @Pattern on UpdateProfileRequest.displayName: no control characters (\p{Cc}),
 * no invisible/format ones such as zero-width or right-to-left override (\p{Cf}), no line or paragraph
 * separators (\p{Zl}, \p{Zp}).
 */
export const displayNameChars: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value as string;
  if (!value) {
    return null;
  }
  return /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(value) ? { displayNameChars: true } : null;
};

/** Case numbers are exactly three digits: 001, 042... */
export const caseCode: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value as string;
  if (!value) {
    return null;
  }
  return /^\d{3}$/.test(value) ? null : { caseCode: true };
};

/**
 * For a control that holds a list (for example the ticked evidence): at least one item.
 * The accusation form uses it, so the Accuse button stays disabled with nothing ticked.
 */
export const atLeastOne: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value as unknown;
  return Array.isArray(value) && value.length > 0 ? null : { atLeastOne: true };
};
