import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AppComponent, isLandingUrl } from './app.component';
import { AuthService } from './core/services/auth.service';

describe('isLandingUrl', () => {
  it('is true for the root, with or without a query or fragment', () => {
    expect(isLandingUrl('')).toBe(true);
    expect(isLandingUrl('/')).toBe(true);
    expect(isLandingUrl('/?ref=mail')).toBe(true);
    expect(isLandingUrl('/#record')).toBe(true);
  });

  it('is false for every other page', () => {
    expect(isLandingUrl('/cases')).toBe(false);
    expect(isLandingUrl('/dashboard')).toBe(false);
    expect(isLandingUrl('/cases/new?x=/')).toBe(false);
  });
});

describe('AppComponent header', () => {
  let fixture: ComponentFixture<AppComponent>;
  let router: Router;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', pathMatch: 'full', children: [] },
          { path: 'cases', children: [] },
        ]),
        // the app header needs these two members of AuthService
        { provide: AuthService, useValue: { isLoggedIn: signal(false), currentUser: signal(null) } },
      ],
    });
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(AppComponent);
  });

  it('shows the app header on /cases', async () => {
    await router.navigateByUrl('/cases');
    fixture.detectChanges();

    expect(el().querySelector('app-header')).not.toBeNull();
  });

  it('hides the app header on /, where the landing page has its own', async () => {
    await router.navigateByUrl('/');
    fixture.detectChanges();

    expect(el().querySelector('app-header')).toBeNull();
  });

  it('follows the navigation: hidden on /, back on /cases, hidden again on /', async () => {
    await router.navigateByUrl('/');
    fixture.detectChanges();
    expect(el().querySelector('app-header')).toBeNull();

    await router.navigateByUrl('/cases');
    fixture.detectChanges();
    expect(el().querySelector('app-header')).not.toBeNull();

    await router.navigateByUrl('/');
    fixture.detectChanges();
    expect(el().querySelector('app-header')).toBeNull();
  });
});
