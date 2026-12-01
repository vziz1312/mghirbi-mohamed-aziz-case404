import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, convertToParamMap, provideRouter } from '@angular/router';
import { firstValueFrom, Observable, of, throwError } from 'rxjs';
import { CaseFile } from '../models/case-file.model';
import { CaseService } from '../services/case.service';
import { playableGuard } from './playable.guard';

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

describe('playableGuard', () => {
  const get = vi.fn();

  /** Runs the guard for /cases/<id>/investigate. A redirect (UrlTree) or true can come back directly or as an observable. */
  async function run(id: string): Promise<boolean | UrlTree> {
    const route = { paramMap: convertToParamMap({ id }) } as ActivatedRouteSnapshot;
    const result = TestBed.runInInjectionContext(() => playableGuard(route, {} as RouterStateSnapshot));
    if (typeof result === 'boolean' || result instanceof UrlTree) {
      return result;
    }
    return firstValueFrom(result as Observable<boolean | UrlTree>);
  }

  // Used by every test that expects a redirect: first check it IS a redirect (not `true`), then read where it goes.
  // Without the first check, a guard that wrongly returns true would crash inside serializeUrl with an unclear error.
  const url = (result: boolean | UrlTree) => {
    expect(result).toBeInstanceOf(UrlTree);
    return TestBed.inject(Router).serializeUrl(result as UrlTree);
  };

  beforeEach(() => {
    get.mockReset();
    get.mockReturnValue(of(aCase));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: CaseService, useValue: { get } }],
    });
  });

  it('lets a playable case through', async () => {
    expect(await run('7')).toBe(true);
    expect(get).toHaveBeenCalledWith(7);
  });

  it('sends a draft case to its detail page /cases/:id', async () => {
    get.mockReturnValue(of({ ...aCase, playable: false }));

    expect(url(await run('7'))).toBe('/cases/7');
  });

  it('sends a missing case (404) to /not-found', async () => {
    get.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));

    expect(url(await run('999'))).toBe('/not-found');
  });

  it('sends any other error (500) to /cases/:id, where the page shows its own error', async () => {
    get.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));

    expect(url(await run('7'))).toBe('/cases/7');
  });

  it('sends a non-numeric id to /not-found without calling the API', async () => {
    expect(url(await run('abc'))).toBe('/not-found');
    expect(get).not.toHaveBeenCalled();
  });

  it('sends id 0 and negative ids to /not-found without calling the API', async () => {
    expect(url(await run('0'))).toBe('/not-found');
    expect(url(await run('-3'))).toBe('/not-found');
    expect(get).not.toHaveBeenCalled();
  });
});
