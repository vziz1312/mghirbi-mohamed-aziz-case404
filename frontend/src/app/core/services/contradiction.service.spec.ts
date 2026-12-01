import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Contradictions } from '../models/contradiction.model';
import { ContradictionService } from './contradiction.service';

const list = (...pairs: [number, number][]): Contradictions => ({
  contradictions: pairs.map(([statementId, evidenceId]) => ({ statementId, evidenceId })),
});

describe('ContradictionService', () => {
  let service: ContradictionService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ContradictionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('starts with no list', () => {
    expect(service.pairs()).toBeNull();
  });

  it('load() asks for the pairs of that case and stores them', () => {
    service.load(7).subscribe();

    const req = http.expectOne('/api/cases/7/contradictions');
    expect(req.request.method).toBe('GET');
    req.flush(list([30, 11], [31, 12]));

    expect(service.pairs()).toEqual(list([30, 11], [31, 12]).contradictions);
  });

  it('load() keeps an empty list as it is (nothing defined yet is not an error)', () => {
    service.load(7).subscribe();
    http.expectOne('/api/cases/7/contradictions').flush(list());

    expect(service.pairs()).toEqual([]);
  });

  it('save() sends the whole list, and only ids, to PUT /api/cases/:id/contradictions', () => {
    service.save(7, [{ statementId: 30, evidenceId: 11 }]).subscribe();

    const req = http.expectOne('/api/cases/7/contradictions');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ contradictions: [{ statementId: 30, evidenceId: 11 }] });
    req.flush(list([30, 11]));
  });

  it('save() stores the answer: the new list replaces the old one', () => {
    service.load(7).subscribe();
    http.expectOne('/api/cases/7/contradictions').flush(list([30, 11]));

    service.save(7, []).subscribe();
    http.expectOne('/api/cases/7/contradictions').flush(list());

    expect(service.pairs()).toEqual([]);
  });

  it('load() with a 403 fails and leaves the list unchanged', () => {
    service.load(7).subscribe();
    http.expectOne('/api/cases/7/contradictions').flush(list([30, 11]));
    let failure: unknown;

    service.load(8).subscribe({ error: (e) => (failure = e) });
    http.expectOne('/api/cases/8/contradictions').flush(
      { detail: 'Only the author of this case or an admin can modify it' },
      { status: 403, statusText: 'Forbidden' },
    );

    expect((failure as HttpErrorResponse).status).toBe(403);
    expect(service.pairs()).toEqual(list([30, 11]).contradictions);   // a refused load changes nothing
  });

  it('save() with a 400 fails and keeps the previous list', () => {
    service.load(7).subscribe();
    http.expectOne('/api/cases/7/contradictions').flush(list([30, 11]));
    let failure: unknown;

    service.save(7, [{ statementId: 99, evidenceId: 11 }]).subscribe({ error: (e) => (failure = e) });
    http.expectOne('/api/cases/7/contradictions').flush(
      { detail: 'Some statements or evidence items do not belong to this case' },
      { status: 400, statusText: 'Bad Request' },
    );

    expect((failure as HttpErrorResponse).status).toBe(400);
    expect(service.pairs()).toEqual(list([30, 11]).contradictions);
  });

  it('clear() forgets the list', () => {
    service.load(7).subscribe();
    http.expectOne('/api/cases/7/contradictions').flush(list([30, 11]));

    service.clear();

    expect(service.pairs()).toBeNull();
  });
});
