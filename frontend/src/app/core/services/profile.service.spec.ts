import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Profile } from '../models/profile.model';
import { ProfileService } from './profile.service';

const URL = '/api/users/me/profile';

const profile: Profile = {
  username: 'nora',
  totalPoints: 45,
  solvedCount: 2,
  createdCount: 1,
  solved: [
    { caseId: 3, title: 'Cold Ledger', difficulty: 'HARD', pointsEarned: 30, solvedAt: '2026-11-28T08:30:00Z' },
    { caseId: 1, title: 'The Last Photograph', difficulty: 'EASY', pointsEarned: 15, solvedAt: '2026-11-03T09:00:00Z' },
  ],
  activity: [
    { date: '2026-11-03', count: 1 },
    { date: '2026-11-28', count: 1 },
  ],
};

describe('ProfileService', () => {
  let service: ProfileService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ProfileService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('get() GETs /api/users/me/profile and returns the typed profile', () => {
    let received: Profile | undefined;

    service.get().subscribe((p) => (received = p));

    const req = http.expectOne(URL);
    expect(req.request.method).toBe('GET');
    req.flush(profile);
    expect(received).toEqual(profile);
  });

  it('get() has no user id in the URL or the query: the server reads the user from the token', () => {
    service.get().subscribe();

    const req = http.expectOne(URL);
    expect(req.request.urlWithParams).toBe(URL);
    expect(req.request.body).toBeNull();
    req.flush(profile);
  });

  it('get() keeps nothing: a second call is a second request', () => {
    service.get().subscribe();
    http.expectOne(URL).flush(profile);
    service.get().subscribe();

    http.expectOne(URL).flush(profile);
  });

  it.each([[401, 'Authentication required']])('get() passes a %i ProblemDetail on to the caller', (code, detail) => {
    let failure: { status: number; detail: string } | undefined;

    service.get().subscribe({ error: (e) => (failure = { status: e.status, detail: e.error.detail }) });
    http.expectOne(URL).flush({ detail }, { status: code, statusText: 'Error' });

    expect(failure).toEqual({ status: code, detail });
  });
});
