import { HttpErrorResponse } from '@angular/common/http';
import { toLoadFailure } from './api-error';

describe('toLoadFailure', () => {
  const http = (status: number, body: unknown = null) => new HttpErrorResponse({ status, error: body });

  it('status 0 means the API is unreachable', () => {
    const failure = toLoadFailure(http(0));
    expect(failure.kind).toBe('unreachable');
    expect(failure.message).toContain('Cannot reach');
  });

  it('404 is "not-found" and keeps the API detail', () => {
    const failure = toLoadFailure(http(404, { detail: 'Case 9 not found' }));
    expect(failure).toEqual({ kind: 'not-found', message: 'Case 9 not found' });
  });

  it('401 is "unauthorized"', () => {
    expect(toLoadFailure(http(401)).kind).toBe('unauthorized');
  });

  it('403 is "forbidden" and 409 is "conflict"', () => {
    expect(toLoadFailure(http(403, { detail: 'You cannot solve your own case' })).kind).toBe('forbidden');
    expect(toLoadFailure(http(409)).kind).toBe('conflict');
  });

  it('any other status is "other"', () => {
    expect(toLoadFailure(http(500)).kind).toBe('other');
  });

  it('an error that is not an HTTP error is "other" with a generic message', () => {
    expect(toLoadFailure(new Error('boom'))).toEqual({ kind: 'other', message: 'Something went wrong.' });
  });
});
