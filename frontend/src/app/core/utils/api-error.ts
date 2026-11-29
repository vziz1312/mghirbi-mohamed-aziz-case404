import { HttpErrorResponse } from '@angular/common/http';

/** What kind of failure it was, so a page can react differently (retry, "not found", ...). */
export type FailureKind = 'unreachable' | 'not-found' | 'unauthorized' | 'forbidden' | 'conflict' | 'other';

export interface LoadFailure {
  kind: FailureKind;
  message: string;
}

/** Turns any error from HttpClient into a typed failure with a message ready to display. */
export function toLoadFailure(err: unknown): LoadFailure {
  const message = apiErrorMessage(err);
  if (!(err instanceof HttpErrorResponse)) {
    return { kind: 'other', message };
  }
  switch (err.status) {
    case 0:
      return { kind: 'unreachable', message };
    case 404:
      return { kind: 'not-found', message };
    case 401:
      return { kind: 'unauthorized', message };
    case 403:
      return { kind: 'forbidden', message };
    case 409:
      return { kind: 'conflict', message };
    default:
      return { kind: 'other', message };
  }
}

export function apiErrorMessage(err: unknown): string {
  if (!(err instanceof HttpErrorResponse)) {
    return 'Something went wrong.';
  }
  if (err.status === 0) {
    return 'Cannot reach the archive server. Is the API running?';
  }
  const fieldErrors = err.error?.errors as Record<string, string> | undefined;
  if (fieldErrors) {
    return Object.entries(fieldErrors)
      .map(([field, message]) => `${field}: ${message}`)
      .join(' · ');
  }
  return err.error?.detail ?? `Request failed (${err.status}).`;
}
