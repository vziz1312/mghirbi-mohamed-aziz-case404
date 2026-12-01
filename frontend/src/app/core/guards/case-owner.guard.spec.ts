import { provideHttpClient } from '@angular/common/http';
import { HttpErrorResponse } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, convertToParamMap, provideRouter } from '@angular/router';
import { firstValueFrom, Observable, of, throwError } from 'rxjs';
import { CaseFile } from '../models/case-file.model';
import { AuthService } from '../services/auth.service';
import { CaseService } from '../services/case.service';
import { caseOwnerGuard } from './case-owner.guard';

const aCase: CaseFile = {
  id: 7,
  code: '001',
  title: 'The Last Photograph',
  category: 'Theft',
  difficulty: 'EASY',
  status: 'OPEN',
  location: 'Baker Street',
  incidentDate: '2026-01-10',
  victimName: 'A. Marlow',
  description: null,
  suspectCount: 2,
  evidenceCount: 2,
  authorUsername: 'holmes',
  playable: true,
};

describe('caseOwnerGuard', () => {
  const restoring = signal(false);
  const canModify = vi.fn();
  const get = vi.fn();

  /** Runs the guard for /cases/<id>/manage and waits for its answer (the guard is asynchronous). */
  async function run(id: string): Promise<boolean | UrlTree> {
    const route = { paramMap: convertToParamMap({ id }) } as ActivatedRouteSnapshot;
    const result = TestBed.runInInjectionContext(() => caseOwnerGuard(route, {} as RouterStateSnapshot));
    if (typeof result === 'boolean' || result instanceof UrlTree) {
      return result;
    }
    const answer = firstValueFrom(result as Observable<boolean | UrlTree>);
    TestBed.tick();   // lets toObservable(restoring) emit
    return answer;
  }

  const url = (tree: boolean | UrlTree) => TestBed.inject(Router).serializeUrl(tree as UrlTree);

  beforeEach(() => {
    restoring.set(false);
    canModify.mockReset();
    get.mockReset();
    get.mockReturnValue(of(aCase));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { restoring, canModify } },
        { provide: CaseService, useValue: { get } },
      ],
    });
  });

  it('lets the author through', async () => {
    canModify.mockReturnValue(true);

    expect(await run('7')).toBe(true);
    expect(canModify).toHaveBeenCalledWith(aCase);
  });

  it('lets an ADMIN through (canModify is true for the case of another author)', async () => {
    canModify.mockReturnValue(true);

    expect(await run('7')).toBe(true);
  });

  it('sends a stranger to the public case file /cases/:id', async () => {
    canModify.mockReturnValue(false);

    expect(url(await run('7'))).toBe('/cases/7');
  });

  it('waits for the restore to finish before loading the case', async () => {
    restoring.set(true);
    canModify.mockReturnValue(true);
    const route = { paramMap: convertToParamMap({ id: '7' }) } as ActivatedRouteSnapshot;
    const result = TestBed.runInInjectionContext(() => caseOwnerGuard(route, {} as RouterStateSnapshot));
    const answer = firstValueFrom(result as Observable<boolean | UrlTree>);
    TestBed.tick();

    expect(get).not.toHaveBeenCalled();   // still restoring: nobody is judged yet

    restoring.set(false);
    TestBed.tick();

    expect(await answer).toBe(true);
    expect(get).toHaveBeenCalledWith(7);
  });

  it('sends a missing case (404) to /not-found', async () => {
    get.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));

    expect(url(await run('999'))).toBe('/not-found');
  });

  it('sends a non-numeric id to /not-found without calling the API', async () => {
    expect(url(await run('abc'))).toBe('/not-found');
    expect(get).not.toHaveBeenCalled();
  });

  it('sends a server error (500) to /cases/:id, where the page shows its own error', async () => {
    get.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));

    expect(url(await run('7'))).toBe('/cases/7');
  });
});

/** Same guard with the real AuthService, to test a logout while /me is still pending. */
describe('caseOwnerGuard with the real AuthService', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('case404.token', 'jwt-token');
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  afterEach(() => localStorage.clear());

  it('logout while restoring: the guard stops waiting and the late /me answer does not log the user in again', async () => {
    const http = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthService);
    const router = TestBed.inject(Router);
    const route = { paramMap: convertToParamMap({ id: '7' }) } as ActivatedRouteSnapshot;

    const result = TestBed.runInInjectionContext(() => caseOwnerGuard(route, {} as RouterStateSnapshot));
    const answer = firstValueFrom(result as Observable<boolean | UrlTree>);
    TestBed.tick();
    const me = http.expectOne('/api/auth/me');
    http.expectNone('/api/cases/7');          // /me has not answered: still waiting

    auth.logout();
    TestBed.tick();
    http.expectOne('/api/cases/7').flush(aCase);   // the wait is over: the case is loaded
    me.flush({ id: 1, username: 'holmes', email: 'h@b.uk', role: 'USER', createdAt: '2026-11-01T10:00:00Z' });

    expect(router.serializeUrl((await answer) as UrlTree)).toBe('/cases/7');   // nobody is logged in: not allowed
    expect(auth.currentUser()).toBeNull();
    http.verify();
  });
});
