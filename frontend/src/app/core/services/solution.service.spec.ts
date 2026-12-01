import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Solution, SolutionInput } from '../models/solution.model';
import { SolutionService } from './solution.service';

const draft = (overrides: Partial<Solution> = {}): Solution => ({
  culpritSuspectId: 3,
  keyEvidenceIds: [10, 11],
  explanation: 'Her key tag opened the studio door at 22:40.',
  playable: false,
  missing: ['Solution saved'],
  ...overrides,
});

const input: SolutionInput = {
  culpritSuspectId: 3,
  keyEvidenceIds: [10, 11],
  explanation: 'Her key tag opened the studio door at 22:40.',
};

describe('SolutionService', () => {
  let service: SolutionService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SolutionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('starts with no draft', () => {
    expect(service.solution()).toBeNull();
  });

  it('load() asks for the draft of that case and stores it', () => {
    service.load(7).subscribe();

    const req = http.expectOne('/api/cases/7/solution');
    expect(req.request.method).toBe('GET');
    req.flush(draft());

    expect(service.solution()).toEqual(draft());
  });

  it('load() keeps an empty draft as it is (nothing saved yet is not an error)', () => {
    service.load(7).subscribe();
    http.expectOne('/api/cases/7/solution').flush(
      draft({ culpritSuspectId: null, keyEvidenceIds: [], explanation: null, missing: ['Solution saved'] }),
    );

    expect(service.solution()?.culpritSuspectId).toBeNull();
    expect(service.solution()?.keyEvidenceIds).toEqual([]);
    expect(service.solution()?.missing).toEqual(['Solution saved']);
  });

  it('save() sends exactly the three fields to PUT /api/cases/:id/solution', () => {
    service.save(7, input).subscribe();

    const req = http.expectOne('/api/cases/7/solution');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(input);
    req.flush(draft());
  });

  it('save() stores the answer: the new checklist replaces the old one', () => {
    service.load(7).subscribe();
    http.expectOne('/api/cases/7/solution').flush(draft({ missing: ['Solution saved'] }));

    service.save(7, input).subscribe();
    http.expectOne('/api/cases/7/solution').flush(draft({ playable: true, missing: [] }));

    expect(service.solution()?.playable).toBe(true);
    expect(service.solution()?.missing).toEqual([]);
  });

  it('load() with a 403 fails and leaves the draft unchanged', () => {
    service.load(7).subscribe();
    http.expectOne('/api/cases/7/solution').flush(draft());
    let failure: unknown;

    service.load(8).subscribe({ error: (e) => (failure = e) });
    http.expectOne('/api/cases/8/solution').flush(
      { detail: 'Only the author of this case or an admin can modify it' },
      { status: 403, statusText: 'Forbidden' },
    );

    expect(failure).toBeInstanceOf(HttpErrorResponse);
    expect((failure as HttpErrorResponse).status).toBe(403);
    expect(service.solution()).toEqual(draft());   // still the case-7 draft: a refused load changes nothing
  });

  it('save() with a 400 fails and keeps the previous draft', () => {
    service.load(7).subscribe();
    http.expectOne('/api/cases/7/solution').flush(draft());
    let failure: unknown;

    service.save(7, input).subscribe({ error: (e) => (failure = e) });
    http.expectOne('/api/cases/7/solution').flush(
      { detail: 'The culprit does not belong to this case' },
      { status: 400, statusText: 'Bad Request' },
    );

    expect((failure as HttpErrorResponse).status).toBe(400);
    expect(service.solution()).toEqual(draft());
  });

  it('clear() forgets the draft', () => {
    service.load(7).subscribe();
    http.expectOne('/api/cases/7/solution').flush(draft());

    service.clear();

    expect(service.solution()).toBeNull();
  });
});
