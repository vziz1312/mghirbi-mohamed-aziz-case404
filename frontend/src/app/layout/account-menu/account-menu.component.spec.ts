import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AccountMenuComponent } from './account-menu.component';

describe('AccountMenuComponent', () => {
  let fixture: ComponentFixture<AccountMenuComponent>;
  let router: Router;
  let loggedOut: number;
  const el = () => fixture.nativeElement as HTMLElement;
  const trigger = () => el().querySelector('button.avatar') as HTMLButtonElement;
  const menu = () => el().querySelector('ul.menu');
  const items = () => Array.from(el().querySelectorAll('.menu .item')) as HTMLElement[];
  const logOutButton = () => el().querySelector('.menu button.item') as HTMLButtonElement;

  function show(username = 'nora') {
    loggedOut = 0;
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'profile', children: [] }, { path: 'other', children: [] }])],
    });
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(AccountMenuComponent);
    fixture.componentRef.setInput('username', username);
    fixture.componentInstance.loggedOut.subscribe(() => loggedOut++);
    fixture.detectChanges();
  }

  /** Clicks the avatar and lets the effect (the document listener) run. */
  function openMenu() {
    trigger().click();
    fixture.detectChanges();
  }

  describe('the avatar', () => {
    it('shows the first letter of the username in capitals', () => {
      show('nora');

      expect(trigger().textContent?.trim()).toBe('N');
    });

    it('has an accessible name with the username, and no aria-haspopup or aria-controls', () => {
      show('nora');

      expect(trigger().getAttribute('aria-label')).toBe('Account menu, nora');
      expect(trigger().hasAttribute('aria-haspopup')).toBe(false);
      expect(trigger().hasAttribute('aria-controls')).toBe(false);
    });
  });

  describe('opening and closing', () => {
    it('is closed at first: no menu in the page, aria-expanded is false', () => {
      show();

      expect(menu()).toBeNull();
      expect(trigger().getAttribute('aria-expanded')).toBe('false');
    });

    it('opens with a click on the avatar: aria-expanded is true and the three items are there', () => {
      show();
      openMenu();

      expect(trigger().getAttribute('aria-expanded')).toBe('true');
      expect(items().map((item) => item.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
        'Profile',
        'Edit profile soon',
        'Log out',
      ]);
      expect(el().querySelector('a.item')?.getAttribute('href')).toBe('/profile');
    });

    it('closes with a second click on the avatar', () => {
      show();
      openMenu();
      openMenu();

      expect(menu()).toBeNull();
      expect(trigger().getAttribute('aria-expanded')).toBe('false');
    });

    it('closes on Escape and puts the focus back on the avatar', () => {
      show();
      openMenu();
      logOutButton().focus();

      logOutButton().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      fixture.detectChanges();

      expect(menu()).toBeNull();
      expect(document.activeElement).toBe(trigger());
    });

    it('ignores Escape while it is closed (the focus stays where it was)', () => {
      show();
      const elsewhere = document.createElement('button');
      document.body.appendChild(elsewhere);
      elsewhere.focus();

      el().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

      expect(document.activeElement).toBe(elsewhere);
      elsewhere.remove();
    });

    it('closes on a click outside the component', () => {
      show();
      openMenu();

      document.body.click();
      fixture.detectChanges();

      expect(menu()).toBeNull();
    });

    it('stays open on a click inside the menu that is not on an item', () => {
      show();
      openMenu();

      (menu() as HTMLElement).click();
      fixture.detectChanges();

      expect(menu()).not.toBeNull();
    });

    it('closes when the Profile link is chosen, even if the route does not change', () => {
      show();
      openMenu();

      (el().querySelector('a.item') as HTMLAnchorElement).click();
      fixture.detectChanges();

      expect(menu()).toBeNull();
    });

    it('closes on a route change', async () => {
      show();
      openMenu();

      await router.navigateByUrl('/other');
      fixture.detectChanges();

      expect(menu()).toBeNull();
    });

    it('closes when the keyboard focus leaves the component', () => {
      show();
      openMenu();
      const outside = document.createElement('button');
      document.body.appendChild(outside);

      logOutButton().dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: outside }));
      fixture.detectChanges();

      expect(menu()).toBeNull();
      outside.remove();
    });

    it('stays open when the focus moves from one item to another', () => {
      show();
      openMenu();

      trigger().dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: logOutButton() }));
      fixture.detectChanges();

      expect(menu()).not.toBeNull();
    });
  });

  describe('items', () => {
    it('Log out tells the parent once and closes the menu', () => {
      show();
      openMenu();

      logOutButton().click();
      fixture.detectChanges();

      expect(loggedOut).toBe(1);
      expect(menu()).toBeNull();
    });

    it('Edit profile is plain text: no link, not focusable, marked disabled, with a visible "soon"', () => {
      show();
      openMenu();

      const edit = items()[1];
      expect(edit.tagName).toBe('SPAN');
      expect(edit.hasAttribute('href')).toBe(false);
      expect(edit.hasAttribute('tabindex')).toBe(false);
      expect(edit.getAttribute('aria-disabled')).toBe('true');
      expect(edit.textContent).toContain('Edit profile');
      expect(edit.querySelector('.soon')?.textContent).toContain('soon');
    });
  });

  describe('document click listener hygiene', () => {
    type Spy = { mock: { calls: unknown[][] }; mockRestore: () => void };
    let addSpy: Spy;
    let removeSpy: Spy;
    /** The calls made for 'click' only, as [type, handler, ...]. */
    const clickCalls = (spy: Spy) => spy.mock.calls.filter((call) => call[0] === 'click');
    const handlersOf = (calls: unknown[][]) => calls.map((call) => call[1]);

    beforeEach(() => {
      addSpy = vi.spyOn(document, 'addEventListener');
      removeSpy = vi.spyOn(document, 'removeEventListener');
    });

    afterEach(() => {
      addSpy.mockRestore();
      removeSpy.mockRestore();
    });

    it('adds no click listener on the document while the menu is closed', () => {
      show();

      expect(clickCalls(addSpy).length).toBe(0);
    });

    it('adds exactly one when the menu opens, and removes that same one when it closes', () => {
      show();
      openMenu();

      expect(clickCalls(addSpy).length).toBe(1);
      expect(clickCalls(removeSpy).length).toBe(0);
      const handler = clickCalls(addSpy)[0][1];

      openMenu(); // closes it
      expect(handlersOf(clickCalls(removeSpy))).toEqual([handler]);
    });

    it('adds a fresh listener each time it opens, so none piles up', () => {
      show();
      openMenu();
      openMenu();
      openMenu();
      openMenu();

      expect(clickCalls(addSpy).length).toBe(2);
      expect(clickCalls(removeSpy).length).toBe(2);
    });

    it('removes the listener when the component is destroyed while the menu is open', () => {
      show();
      openMenu();
      const handler = clickCalls(addSpy)[0][1];
      expect(clickCalls(removeSpy).length).toBe(0);

      fixture.destroy();

      expect(handlersOf(clickCalls(removeSpy))).toEqual([handler]);
    });

    it('does not touch the document when it is destroyed while closed', () => {
      show();

      fixture.destroy();

      expect(clickCalls(addSpy).length).toBe(0);
      expect(clickCalls(removeSpy).length).toBe(0);
    });
  });
});
