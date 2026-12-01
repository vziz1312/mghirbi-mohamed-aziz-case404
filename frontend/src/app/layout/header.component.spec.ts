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
  const loggedIn = signal(false);
  const currentUser = signal<User | null>(null);
  const el = () => fixture.nativeElement as HTMLElement;
  const menu = () => el().querySelector('app-account-menu');
  const avatar = () => el().querySelector('app-account-menu button.avatar') as HTMLButtonElement | null;
  const signIn = () => el().querySelector('a.signin');

  /** token = is there a stored token; user = the user the /me call returned (null while it is pending). */
  function show(token: boolean, loadedUser: User | null = token ? user : null) {
    logouts = 0;
    loggedIn.set(token);
    currentUser.set(loadedUser);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'profile', children: [] }, { path: 'login', children: [] }]),
        {
          provide: AuthService,
          useValue: {
            isLoggedIn: loggedIn,
            currentUser,
            logout: () => logouts++,
          },
        },
      ],
    });
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();
  }

  it('shows only a Sign in link when logged out', () => {
    show(false);

    expect(signIn()).not.toBeNull();
    expect(menu()).toBeNull();
    expect(el().querySelector('.end button')).toBeNull();
  });

  it('shows the avatar with the first letter of the username when logged in, and no Sign in link', () => {
    show(true);

    expect(avatar()?.textContent?.trim()).toBe('I');
    expect(avatar()?.getAttribute('aria-label')).toBe('Account menu, inspector_nova');
    expect(signIn()).toBeNull();
  });

  it('shows the chosen glyph and names the button after the display name', () => {
    show(true, { ...user, displayName: 'Nova Reyes', avatar: 'lantern' });

    expect(avatar()?.querySelector('svg')).not.toBeNull();
    expect(avatar()?.getAttribute('aria-label')).toBe('Account menu, Nova Reyes');
  });

  it('updates at once when the user signal changes, as after saving on /profile/edit', () => {
    show(true);
    expect(avatar()?.textContent?.trim()).toBe('I');

    currentUser.set({ ...user, displayName: 'Zed', avatar: 'stamp' });   // what AuthService.updateProfile does
    fixture.detectChanges();

    expect(avatar()?.querySelector('svg')).not.toBeNull();
    expect(avatar()?.getAttribute('aria-label')).toBe('Account menu, Zed');

    currentUser.set({ ...user, displayName: null, avatar: null });   // cleared again
    fixture.detectChanges();
    expect(avatar()?.textContent?.trim()).toBe('I');
    expect(avatar()?.getAttribute('aria-label')).toBe('Account menu, inspector_nova');
  });

  it('shows neither Sign in nor the avatar while the user is still loading after a reload', () => {
    show(true, null);

    expect(signIn()).toBeNull();
    expect(menu()).toBeNull();
  });

  it('shows the avatar as soon as the user arrives, without ever showing Sign in', () => {
    show(true, null);

    currentUser.set(user);
    fixture.detectChanges();

    expect(avatar()?.textContent?.trim()).toBe('I');
    expect(signIn()).toBeNull();
  });

  it('goes back to Sign in after the logout empties the token and the user', () => {
    show(true);

    loggedIn.set(false);
    currentUser.set(null);
    fixture.detectChanges();

    expect(signIn()).not.toBeNull();
    expect(menu()).toBeNull();
  });

  it('still has the main menu links', () => {
    show(true);

    const links = Array.from(el().querySelectorAll('nav a')).map((a) => a.getAttribute('href'));
    expect(links).toEqual(['/dashboard', '/cases']);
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
});
