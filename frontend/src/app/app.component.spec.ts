import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
import { AuthService } from './core/services/auth.service';

describe('AppComponent', () => {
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
        // the header needs these two members of AuthService
        { provide: AuthService, useValue: { isLoggedIn: signal(false), currentUser: signal(null) } },
      ],
    });
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(AppComponent);
  });

  it('shows the same header on every page, the landing page ("/") included', async () => {
    for (const url of ['/', '/cases', '/']) {
      await router.navigateByUrl(url);
      fixture.detectChanges();

      expect(el().querySelectorAll('app-header').length).toBe(1);
    }
  });

  describe('skip to content', () => {
    const skip = () => el().querySelector('a.skip') as HTMLAnchorElement;

    it('is the first thing the Tab key reaches, before the header, and points to <main>', async () => {
      await router.navigateByUrl('/cases');
      fixture.detectChanges();

      const focusable = el().querySelectorAll('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])');
      expect(focusable[0]).toBe(skip());
      expect(skip().textContent?.trim()).toBe('Skip to content');
      expect(skip().getAttribute('href')).toBe('#main');
      expect(el().querySelector('main')?.id).toBe('main');
      expect(el().querySelector('main')?.getAttribute('tabindex')).toBe('-1');   // focusable by script, not by Tab
    });

    it('moves the focus to <main> and does not follow the link (with <base href="/"> it would load the landing page)', async () => {
      await router.navigateByUrl('/cases');
      fixture.detectChanges();

      const click = new MouseEvent('click', { bubbles: true, cancelable: true });
      skip().dispatchEvent(click);

      expect(click.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(el().querySelector('main'));
    });

    it('is out of sight until it has the focus', async () => {
      await router.navigateByUrl('/cases');
      fixture.detectChanges();
      const css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');

      // Angular puts an attribute like [_ngcontent-x] inside the selector, hence the [^{]* between the parts
      expect(css).toMatch(/\.skip[^{]*:not\(:focus\)[^{]*\{[^}]*clip-path\s*:\s*inset\(50%\)/);
      expect(css).toMatch(/\.skip[^{]*:focus[^{]*\{[^}]*background\s*:\s*var\(--paper\)/);
    });
  });

  it('has the header first and then the one <main> that holds the routed page', async () => {
    await router.navigateByUrl('/cases');
    fixture.detectChanges();

    const header = el().querySelector('app-header') as HTMLElement;
    const main = el().querySelector('main') as HTMLElement;
    expect(el().querySelectorAll('main').length).toBe(1);
    expect(header.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(main.contains(header)).toBe(false);
  });
});
