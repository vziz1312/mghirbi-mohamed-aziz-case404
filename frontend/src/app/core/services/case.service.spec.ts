import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CaseFile, CaseInput } from '../models/case-file.model';
import { CaseService } from './case.service';

const sample = (overrides: Partial<CaseFile> = {}): CaseFile => ({
  id: 1,
  code: '001',
  title: 'The Last Photograph',
  category: 'Homicide',
  difficulty: 'MEDIUM',
  status: 'IN_PROGRESS',
  location: 'Paris',
  incidentDate: '2026-10-30',
  victimName: 'Arthur Moreau',
  description: null,
  suspectCount: 4,
  evidenceCount: 5,
  authorUsername: null,
  ...overrides,
});

describe('CaseService', () => {
  let service: CaseService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CaseService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('load() stores the cases returned by the API', () => {
    service.load();
    expect(service.loading()).toBe(true);

    http.expectOne('/api/cases').flush([sample(), sample({ id: 2, code: '002', status: 'CLOSED' })]);

    expect(service.loading()).toBe(false);
    expect(service.cases().length).toBe(2);
  });

  it('computes dashboard figures from the loaded cases', () => {
    service.load();
    http.expectOne('/api/cases').flush([sample(), sample({ id: 2, code: '002', status: 'CLOSED' })]);

    expect(service.totalCases()).toBe(2);
    expect(service.openCases()).toBe(1);
    expect(service.totalSuspects()).toBe(8);
    expect(service.totalEvidence()).toBe(10);
  });

  it('load() exposes a readable error when the API is down', () => {
    service.load();
    http.expectOne('/api/cases').error(new ProgressEvent('error'));

    expect(service.error()).toContain('Cannot reach');
    expect(service.loading()).toBe(false);
  });

  it('create() POSTs the case and adds it to the list', () => {
    const input: CaseInput = {
      code: '002',
      title: 'New case',
      category: 'Fraud',
      difficulty: 'EASY',
      status: 'OPEN',
      location: 'Lyon',
      incidentDate: '2026-09-12',
      victimName: 'Paul Girard',
      description: null,
    };

    service.create(input).subscribe();

    const req = http.expectOne('/api/cases');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(input);
    req.flush(sample({ id: 7, code: '002', title: 'New case' }));

    expect(service.cases().map((c) => c.id)).toEqual([7]);
  });

  it('delete() removes the case from the list', () => {
    service.load();
    http.expectOne('/api/cases').flush([sample(), sample({ id: 2, code: '002' })]);

    service.delete(1).subscribe();
    const req = http.expectOne('/api/cases/1');
    expect(req.request.method).toBe('DELETE');
    req.flush(null);

    expect(service.cases().map((c) => c.id)).toEqual([2]);
  });
});
