import { LoadFailure } from './api-error';

/**
 * The three states of something loaded from the API. A page keeps one of these in a signal
 * and the template picks what to show with @switch or @if on `status`.
 */
export type LoadState<T> =
  | { status: 'loading' }
  | { status: 'error'; failure: LoadFailure }
  | { status: 'ready'; data: T };

export const LOADING: LoadState<never> = { status: 'loading' };

export function ready<T>(data: T): LoadState<T> {
  return { status: 'ready', data };
}

export function failed(failure: LoadFailure): LoadState<never> {
  return { status: 'error', failure };
}
