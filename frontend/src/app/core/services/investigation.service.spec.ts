import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AccusationResult, FlagResult, MyFlags, MySolution, MyStatus } from '../models/investigation.model';
import { InvestigationService } from './investigation.service';

describe('InvestigationService', () => {
  let service: InvestigationService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(InvestigationService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('myStatus() GETs /api/cases/{id}/my-status and returns the typed status', () => {
    const status: MyStatus = { attemptsUsed: 1, attemptsLeft: 2, solved: false, locked: false, pointsEarned: null };
    let received: MyStatus | undefined;

    service.myStatus(5).subscribe((s) => (received = s));

    const req = http.expectOne('/api/cases/5/my-status');
    expect(req.request.method).toBe('GET');
    req.flush(status);
    expect(received).toEqual(status);
  });

  it('myStatus() passes an API error on to the caller', () => {
    let status: number | undefined;

    service.myStatus(5).subscribe({ error: (e) => (status = e.status) });
    http.expectOne('/api/cases/5/my-status').flush({ detail: 'Authentication required' }, { status: 401, statusText: 'Unauthorized' });

    expect(status).toBe(401);
  });

  it('mySolution() GETs /api/cases/{id}/my-solution and returns the verdict', () => {
    const verdict: MySolution = { pointsEarned: 15, attemptsUsed: 2, explanation: 'The key tag proves it.', keyEvidenceIds: [1, 4] };
    let received: MySolution | undefined;

    service.mySolution(5).subscribe((s) => (received = s));

    const req = http.expectOne('/api/cases/5/my-solution');
    expect(req.request.method).toBe('GET');
    req.flush(verdict);
    expect(received).toEqual(verdict);
  });

  it.each([
    [401, 'Authentication required'],
    [403, 'Solve this case to unlock its explanation'],
    [404, 'Case 5 not found'],
  ])('mySolution() passes a %i ProblemDetail on to the caller', (code, detail) => {
    let failure: { status: number; detail: string } | undefined;

    service.mySolution(5).subscribe({ error: (e) => (failure = { status: e.status, detail: e.error.detail }) });
    http.expectOne('/api/cases/5/my-solution').flush({ detail }, { status: code, statusText: 'Error' });

    expect(failure).toEqual({ status: code, detail });
  });

  it('mySolution() keeps nothing: a second call is a second request', () => {
    service.mySolution(5).subscribe();
    http.expectOne('/api/cases/5/my-solution').flush({ pointsEarned: 1, attemptsUsed: 1, explanation: 'x', keyEvidenceIds: [] });
    service.mySolution(5).subscribe();

    http.expectOne('/api/cases/5/my-solution').flush({ pointsEarned: 1, attemptsUsed: 1, explanation: 'x', keyEvidenceIds: [] });
  });

  it('accuse() POSTs the suspect and the evidence ids to /api/cases/{id}/accuse', () => {
    service.accuse(5, { suspectId: 3, evidenceIds: [1, 4] }).subscribe();

    const req = http.expectOne('/api/cases/5/accuse');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ suspectId: 3, evidenceIds: [1, 4] });
    req.flush({ correct: false, attemptsLeft: 2 });
  });

  it('accuse() returns a wrong answer as only { correct: false, attemptsLeft }', () => {
    let result: AccusationResult | undefined;
    service.accuse(5, { suspectId: 3, evidenceIds: [1] }).subscribe((r) => (result = r));

    http.expectOne('/api/cases/5/accuse').flush({ correct: false, attemptsLeft: 2 });

    expect(result).toEqual({ correct: false, attemptsLeft: 2 });
    expect(Object.keys(result as object)).not.toContain('explanation');
  });

  it('accuse() returns a right answer with points, explanation and key evidence', () => {
    const right: AccusationResult = {
      correct: true, pointsEarned: 15, attemptsUsed: 2, attemptsLeft: 1,
      explanation: 'The key tag proves it.', keyEvidenceIds: [1, 4],
    };
    let result: AccusationResult | undefined;
    service.accuse(5, { suspectId: 3, evidenceIds: [1, 4] }).subscribe((r) => (result = r));

    http.expectOne('/api/cases/5/accuse').flush(right);

    expect(result).toEqual(right);
  });

  it.each([
    [400, 'Evidence 9 is not part of this case'],
    [401, 'Authentication required'],
    [403, 'You cannot solve your own case'],
    [409, 'You have already solved this case'],
  ])('accuse() passes a %i ProblemDetail on to the caller', (code, detail) => {
    let failure: { status: number; detail: string } | undefined;

    service.accuse(5, { suspectId: 3, evidenceIds: [1] }).subscribe({
      error: (e) => (failure = { status: e.status, detail: e.error.detail }),
    });
    http.expectOne('/api/cases/5/accuse').flush({ detail }, { status: code, statusText: 'Error' });

    expect(failure).toEqual({ status: code, detail });
  });

  it('flag() POSTs the statement and evidence ids to /api/cases/{id}/flag', () => {
    service.flag(5, { statementId: 7, evidenceId: 4 }).subscribe();

    const req = http.expectOne('/api/cases/5/flag');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ statementId: 7, evidenceId: 4 });
    req.flush({ correct: false, wrongFlagsLeft: 4 });
  });

  it('flag() returns only { correct, wrongFlagsLeft }', () => {
    let result: FlagResult | undefined;
    service.flag(5, { statementId: 7, evidenceId: 4 }).subscribe((r) => (result = r));

    http.expectOne('/api/cases/5/flag').flush({ correct: true, wrongFlagsLeft: 5 });

    expect(result).toEqual({ correct: true, wrongFlagsLeft: 5 });
    expect(Object.keys(result as object).sort()).toEqual(['correct', 'wrongFlagsLeft']);
  });

  it.each([
    [400, 'The statement does not belong to this case'],
    [401, 'Authentication required'],
    [403, 'You cannot flag in your own case'],
    [404, 'Case 5 not found'],
    [409, 'No flags left on this case'],
  ])('flag() passes a %i ProblemDetail on to the caller', (code, detail) => {
    let failure: { status: number; detail: string } | undefined;

    service.flag(5, { statementId: 7, evidenceId: 4 }).subscribe({
      error: (e) => (failure = { status: e.status, detail: e.error.detail }),
    });
    http.expectOne('/api/cases/5/flag').flush({ detail }, { status: code, statusText: 'Error' });

    expect(failure).toEqual({ status: code, detail });
  });

  it('myFlags() GETs /api/cases/{id}/my-flags and returns the found pairs', () => {
    const flags: MyFlags = { found: [{ statementId: 7, evidenceId: 4 }], wrongFlagsLeft: 3 };
    let received: MyFlags | undefined;

    service.myFlags(5).subscribe((f) => (received = f));

    const req = http.expectOne('/api/cases/5/my-flags');
    expect(req.request.method).toBe('GET');
    req.flush(flags);
    expect(received).toEqual(flags);
  });

  it.each([
    [401, 'Authentication required'],
    [404, 'Case 5 not found'],
  ])('myFlags() passes a %i ProblemDetail on to the caller', (code, detail) => {
    let failure: { status: number; detail: string } | undefined;

    service.myFlags(5).subscribe({ error: (e) => (failure = { status: e.status, detail: e.error.detail }) });
    http.expectOne('/api/cases/5/my-flags').flush({ detail }, { status: code, statusText: 'Error' });

    expect(failure).toEqual({ status: code, detail });
  });
});
