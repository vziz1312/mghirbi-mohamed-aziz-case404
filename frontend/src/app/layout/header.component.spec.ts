import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { User } from '../core/models/auth.model';
import { AuthService } from '../core/services/auth.service';
import { HeaderComponent, isCasesSection } from './header.component';

describe('isCasesSection', () => {
  it('is true for the list and for every page of a case', () => {
    for (const url of ['/cases', '/cases?status=OPEN', '/cases/7', '/cases/7/manage', '/cases/7/investigate', '/cases/7/edit']) {
      expect(isCasesSection(url)).toBe(true);
    }
  });

  it('is false for /cases/new (the Create page) and for every other page', () => {
    for (const url of ['/cases/new', '/cases/new?x=1', '/', '/dashboard', '/profile', '/login', '/casesx', '/suspects/3/edit']) {
      expect(isCasesSection(url)).toBe(false);
    }
  });
});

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
  const navLinks = () => Array.from(el().querySelectorAll('nav a.link:not(.signin)')) as HTMLAnchorElement[];
  const css = () => Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');

  /** token = is there a stored token; loadedUser = what /me returned (null while it is pending). */
  function show(token: boolean, loadedUser: User | null = token ? user : null) {
    logouts = 0;
    loggedIn.set(token);
    currentUser.set(loadedUser);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', pathMatch: 'full', children: [] },
          { path: 'dashboard', children: [] },
          { path: 'cases', children: [] },
          { path: 'cases/new', children: [] },
          { path: 'cases/:id', children: [] },
          { path: 'cases/:id/manage', children: [] },
          { path: 'profile', children: [] },
          { path: 'login', children: [] },
        ]),
        { provide: AuthService, useValue: { isLoggedIn: loggedIn, currentUser, logout: () => logouts++ } },
      ],
    });
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();
  }

  /** Go to a page and let routerLinkActive update the links. */
  async function goTo(url: string) {
    await router.navigateByUrl(url);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  describe('the account area (three states)', () => {
    it('shows only a Sign in link, to /login, when logged out', () => {
      show(false);

      expect(signIn()?.getAttribute('href')).toBe('/login');
      expect(signIn()?.textContent?.trim()).toBe('Sign in');
      expect(menu()).toBeNull();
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

    it('goes back to Sign in after the logout empties the token and the user', () => {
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
  });

  describe('the links', () => {
    it('are Overview, Cases and Create, in that order, to the real routes', () => {
      show(false);

      expect(navLinks().map((a) => [a.textContent?.trim(), a.getAttribute('href')])).toEqual([
        ['Overview', '/dashboard'],
        ['Cases', '/cases'],
        ['Create', '/cases/new'],
      ]);
    });

    it('do not include Profile: it lives in the account menu', () => {
      show(true);
      expect(el().querySelector('nav a[href="/profile"]')).toBeNull();

      avatar()?.click();
      fixture.detectChanges();
      const item = el().querySelector('app-account-menu ul.menu a[href="/profile"]');
      expect(item?.textContent?.trim()).toBe('Profile');
    });

    it('have no date on the right any more', () => {
      show(true);

      expect(el().querySelector('.date')).toBeNull();
      expect(el().querySelector('time')).toBeNull();
      expect(el().textContent).not.toMatch(/\b20\d\d\b/);
    });
  });

  describe('accessibility', () => {
    it('has one banner and one navigation named "Main"', () => {
      show(false);

      expect(el().querySelectorAll('header').length).toBe(1);
      expect(el().querySelectorAll('nav').length).toBe(1);
      expect(el().querySelector('nav')?.getAttribute('aria-label')).toBe('Main');
    });

    it('marks the link of the current page with aria-current="page", and no other', async () => {
      show(false);

      await goTo('/dashboard');
      expect(navLinks().map((a) => a.getAttribute('aria-current'))).toEqual(['page', null, null]);

      await goTo('/cases');
      expect(navLinks().map((a) => a.getAttribute('aria-current'))).toEqual([null, 'page', null]);
    });

    it('on /cases/new only Create is current (Cases is not, so two links never say "page" at once)', async () => {
      show(false);

      await goTo('/cases/new');

      expect(navLinks().map((a) => a.getAttribute('aria-current'))).toEqual([null, null, 'page']);
    });

    it('Cases is underlined (class "section") on the list and on a case page, but aria-current only on the list', async () => {
      show(false);
      const cases = () => navLinks()[1];

      await goTo('/cases');
      expect(cases().classList.contains('section')).toBe(true);
      expect(cases().getAttribute('aria-current')).toBe('page');

      await goTo('/cases/7');
      expect(cases().classList.contains('section')).toBe(true);
      expect(cases().hasAttribute('aria-current')).toBe(false);   // the current page is the case, not the list

      await goTo('/cases/7/manage');
      expect(cases().classList.contains('section')).toBe(true);
      expect(cases().hasAttribute('aria-current')).toBe(false);
    });

    it('Cases is not underlined on /cases/new (that is Create), nor on the other pages', async () => {
      show(false);

      for (const url of ['/cases/new', '/dashboard', '/', '/login']) {
        await goTo(url);
        expect(navLinks()[1].classList.contains('section')).toBe(false);
      }
      await goTo('/cases/new');
      expect(navLinks().map((a) => a.getAttribute('aria-current'))).toEqual([null, null, 'page']);
    });

    it('on the landing page no link is current', async () => {
      show(false);

      await goTo('/');

      expect(navLinks().every((a) => !a.hasAttribute('aria-current'))).toBe(true);
    });

    it('marks Sign in as current on /login', async () => {
      show(false);

      await goTo('/login');

      expect(signIn()?.getAttribute('aria-current')).toBe('page');
    });

    it('has the logo and the wordmark inside one named link to the landing page, with the slash as its own element', () => {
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

  describe('style', () => {
    it('is not sticky, has no hard-coded colour, and uses red only for the slash of the logo', () => {
      show(false);
      const own = css();

      expect(own).not.toMatch(/position\s*:\s*sticky/);
      expect(own).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
      expect(own.match(/var\(--stamp\)/g)?.length).toBe(1);
      expect(own).not.toMatch(/var\(--stamp-text\)/);
    });

    it('underlines the current page in brass, not red', () => {
      show(false);
      const own = css();

      expect(own).toMatch(/aria-current[^{]*\{[^}]*text-decoration-color\s*:\s*var\(--brass\)/);
      expect(own).toMatch(/\.section[^{]*\{[^}]*text-decoration-color\s*:\s*var\(--brass\)/);   // the Cases section: same underline
    });
  });
});
