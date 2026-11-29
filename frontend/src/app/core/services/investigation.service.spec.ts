import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MyStatus } from '../models/investigation.model';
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
    const status: MyStatus = { attemptsUsed: 1, attemptsLeft: 2, solved: false, locked: false };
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
});
