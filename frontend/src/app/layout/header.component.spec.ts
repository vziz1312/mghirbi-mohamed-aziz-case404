import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { User } from '../core/models/auth.model';
import { AuthService } from '../core/services/auth.service';
import { HeaderComponent } from './header.component';

const user: User = { id: 5, username: 'inspector_nova', email: 'nova@example.com', role: 'USER', createdAt: '2026-01-01T00:00:00Z' };

describe('HeaderComponent', () => {
  let fixture: ComponentFixture<HeaderComponent>;
  let router: Router;
  let logouts: number;
  const el = () => fixture.nativeElement as HTMLElement;
  const account = () => el().querySelector('a.user') as HTMLAnchorElement | null;

  function show(loggedIn: boolean) {
    logouts = 0;
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'profile', children: [] }, { path: 'login', children: [] }]),
        {
          provide: AuthService,
          useValue: {
            isLoggedIn: signal(loggedIn),
            currentUser: signal<User | null>(loggedIn ? user : null),
            logout: () => logouts++,
          },
        },
      ],
    });
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();
  }

  it('shows a Sign in link and no account link when logged out', () => {
    show(false);

    expect(el().querySelector('a.signin')).not.toBeNull();
    expect(account()).toBeNull();
  });

  it('shows the username as a link to /profile when logged in', () => {
    show(true);

    expect(account()?.getAttribute('href')).toBe('/profile');
    expect(account()?.textContent).toContain('inspector_nova');
    expect(el().querySelector('a.signin')).toBeNull();
  });

  it('tells screen readers that the link leads to the account', () => {
    show(true);

    expect(account()?.querySelector('.visually-hidden')?.textContent).toContain('your account');
  });

  it('marks the link as the current page on /profile, and not elsewhere', async () => {
    show(true);
    expect(account()?.getAttribute('aria-current')).toBeNull();

    await router.navigateByUrl('/profile');
    await fixture.whenStable();
    fixture.detectChanges();

    expect(account()?.getAttribute('aria-current')).toBe('page');
    expect(account()?.classList.contains('active')).toBe(true);
  });

  it('still has the main menu links', () => {
    show(true);

    const links = Array.from(el().querySelectorAll('nav a')).map((a) => a.getAttribute('href'));
    expect(links).toEqual(['/dashboard', '/cases']);
  });

  it('logs out and goes to /login with the Log out button', async () => {
    show(true);

    (el().querySelector('.account button') as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(logouts).toBe(1);
    expect(router.url).toBe('/login');
  });
});
