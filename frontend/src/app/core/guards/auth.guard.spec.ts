import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { authGuard } from './auth.guard';

describe('authGuard', () => {
  const isLoggedIn = signal(false);

  function run(url: string) {
    return TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    );
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { isLoggedIn } }],
    });
  });

  it('lets a logged-in user through', () => {
    isLoggedIn.set(true);

    expect(run('/cases/new')).toBe(true);
  });

  it('sends a logged-out user to /login and keeps the wanted URL as returnUrl', () => {
    isLoggedIn.set(false);

    const result = run('/cases/7/edit') as UrlTree;

    expect(result instanceof UrlTree).toBe(true);
    expect(TestBed.inject(Router).serializeUrl(result)).toBe('/login?returnUrl=%2Fcases%2F7%2Fedit');
  });
});
