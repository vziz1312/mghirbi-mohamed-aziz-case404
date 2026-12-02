import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { NotFoundComponent } from './not-found.component';

describe('NotFoundComponent', () => {
  function setup(signedIn = false) {
    const isLoggedIn = signal(signedIn);
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { isLoggedIn } }],
    });
    const fixture = TestBed.createComponent(NotFoundComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const link = () => el.querySelector('a.back') as HTMLAnchorElement;
    return { fixture, el, link, isLoggedIn };
  }

  it('has one h1, the explanation, and no <main> of its own', () => {
    const { el } = setup();

    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('This file has been removed.');
    expect(el.textContent).toContain('The page you are looking for is missing from the archive.');
    expect(el.querySelector('main')).toBeNull();
  });

  it('hides the eyebrow and the big digits from screen readers, which read "Error 404" once', () => {
    const { el } = setup();
    const eyebrow = el.querySelector('.eyebrow');
    const digits = el.querySelector('.code [aria-hidden="true"]');

    expect(eyebrow?.textContent).toBe('Error');
    expect(eyebrow?.getAttribute('aria-hidden')).toBe('true');
    expect(digits?.textContent).toBe('404');
    expect(digits?.querySelector('.zero')?.textContent).toBe('0');
    expect(el.querySelector('.code .visually-hidden')?.textContent).toBe('Error 404');

    // what is left for a screen reader: the page without its aria-hidden parts
    const read = el.cloneNode(true) as HTMLElement;
    read.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => hidden.remove());
    expect(read.textContent?.match(/Error/g)?.length).toBe(1);
  });

  it('paints the middle 0 with the red made for text, --stamp-text', () => {
    setup();
    const css = Array.from(document.querySelectorAll('style'), (s) => s.textContent ?? '').join('\n');

    expect(css).toMatch(/\.zero[^{]*\{[^}]*color\s*:\s*var\(--stamp-text\)/);
  });

  it('"Back to the desk" goes to the landing page when signed out', () => {
    const { link } = setup(false);

    expect(link().textContent?.trim()).toBe('Back to the desk');
    expect(link().getAttribute('href')).toBe('/');
  });

  it('"Back to the desk" goes to the dashboard when signed in', () => {
    const { link } = setup(true);

    expect(link().getAttribute('href')).toBe('/dashboard');
  });

  it('follows the sign-in state: a logout while on the page changes the target', () => {
    const { fixture, link, isLoggedIn } = setup(true);

    isLoggedIn.set(false);
    fixture.detectChanges();

    expect(link().getAttribute('href')).toBe('/');
  });
});
