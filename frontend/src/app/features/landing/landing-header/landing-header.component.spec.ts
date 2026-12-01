import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { User } from '../../../core/models/auth.model';
import { AuthService } from '../../../core/services/auth.service';
import { LandingHeaderComponent } from './landing-header.component';

const user: User = { id: 5, username: 'inspector_nova', email: 'nova@example.com', role: 'USER', createdAt: '2026-01-01T00:00:00Z' };

describe('LandingHeaderComponent', () => {
  let fixture: ComponentFixture<LandingHeaderComponent>;
  let router: Router;
  let logouts: number;
  const loggedIn = signal(false);
  const currentUser = signal<User | null>(null);
  const el = () => fixture.nativeElement as HTMLElement;
  const menu = () => el().querySelector('app-account-menu');
  const avatar = () => el().querySelector('app-account-menu button.avatar') as HTMLButtonElement | null;
  const signIn = () => el().querySelector('a.signin');

  /** token = is there a stored token; loadedUser = what /me returned (null while it is pending). */
  function show(token: boolean, loadedUser: User | null = token ? user : null) {
    logouts = 0;
    loggedIn.set(token);
    currentUser.set(loadedUser);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'login', children: [] }]),
        { provide: AuthService, useValue: { isLoggedIn: loggedIn, currentUser, logout: () => logouts++ } },
      ],
    });
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(LandingHeaderComponent);
    fixture.detectChanges();
  }

  it('signed out: shows a Sign in link to /login and no avatar menu', () => {
    show(false);

    expect(signIn()?.getAttribute('href')).toBe('/login');
    expect(signIn()?.textContent?.trim()).toBe('Sign in');
    expect(menu()).toBeNull();
  });

  it('signed in: shows the avatar menu with the first letter of the name, and no Sign in link', () => {
    show(true);

    expect(avatar()?.textContent?.trim()).toBe('I');
    expect(avatar()?.getAttribute('aria-label')).toBe('Account menu, inspector_nova');
    expect(signIn()).toBeNull();
  });

  it('/me pending (token but no user yet): shows neither Sign in nor the avatar', () => {
    show(true, null);

    expect(signIn()).toBeNull();
    expect(menu()).toBeNull();
  });

  it('/me pending: the avatar replaces the empty slot when the user arrives, without a Sign in flash', () => {
    show(true, null);

    currentUser.set(user);
    fixture.detectChanges();

    expect(avatar()?.textContent?.trim()).toBe('I');
    expect(signIn()).toBeNull();
  });

  it('goes back to Sign in after the token and the user are cleared', () => {
    show(true);

    loggedIn.set(false);
    currentUser.set(null);
    fixture.detectChanges();

    expect(signIn()).not.toBeNull();
    expect(menu()).toBeNull();
  });

  it('logs out and goes to /login with the Log out item of the menu', async () => {
    show(true);

    (avatar() as HTMLButtonElement).click();
    fixture.detectChanges();
    (el().querySelector('app-account-menu ul.menu button') as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(logouts).toBe(1);
    expect(router.url).toBe('/login');
  });

  it('links Cases, Create and Profile to the real routes, in the order of the design', () => {
    show(false);

    const links = Array.from(el().querySelectorAll('nav a.link:not(.signin)')).map((a) => [
      a.textContent?.trim(),
      a.getAttribute('href'),
    ]);
    expect(links).toEqual([
      ['Cases', '/cases'],
      ['Create', '/cases/new'],
      ['Profile', '/profile'],
    ]);
  });

  it('has the logo and the wordmark, with the slash as its own element, inside one named home link', () => {
    show(false);

    const home = el().querySelector('a.brand') as HTMLAnchorElement;
    expect(home.getAttribute('href')).toBe('/');
    expect(home.getAttribute('aria-label')).toBe('CASE/404 home');
    expect(home.querySelector('app-logo svg')).not.toBeNull();
    expect(home.querySelector('.wordmark')?.textContent).toBe('CASE/404');
    expect(home.querySelector('.wordmark .slash')?.textContent).toBe('/');
    expect(home.querySelector('.wordmark')?.getAttribute('aria-hidden')).toBe('true');
  });
});
