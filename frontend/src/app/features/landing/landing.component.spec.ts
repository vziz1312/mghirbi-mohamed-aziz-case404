import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { LandingComponent } from './landing.component';

describe('LandingComponent', () => {
  let fixture: ComponentFixture<LandingComponent>;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { isLoggedIn: signal(false), currentUser: signal(null), logout: () => {} } },
      ],
    });
    fixture = TestBed.createComponent(LandingComponent);
    fixture.detectChanges();
  });

  it('puts its own header first, the sections inside one main landmark, and the footer last', () => {
    const children = Array.from(el().children).map((c) => c.tagName.toLowerCase());
    const sections = Array.from(el().querySelectorAll('main > *')).map((c) => c.tagName.toLowerCase());

    expect(children).toEqual(['app-landing-header', 'main', 'app-landing-footer']);
    expect(sections).toEqual([
      'app-landing-hero',
      'app-landing-how-it-works',
      'app-landing-write-your-own',
      'app-landing-record',
    ]);
  });

  it('has the landmarks: one banner, one main, one footer and one labelled navigation', () => {
    expect(el().querySelectorAll('header').length).toBe(1);
    expect(el().querySelectorAll('main').length).toBe(1);
    expect(el().querySelectorAll('footer').length).toBe(1);
    expect(el().querySelectorAll('nav').length).toBe(1);
    expect(el().querySelector('nav')?.getAttribute('aria-label')).toBe('Main');
  });

  it('heading levels never skip: each heading is at most one level below the one before it', () => {
    const levels = Array.from(el().querySelectorAll('h1, h2, h3, h4, h5, h6')).map((h) => Number(h.tagName[1]));

    expect(levels[0]).toBe(1);
    levels.slice(1).forEach((level, i) => expect(level).toBeLessThanOrEqual(levels[i] + 1));
  });

  it('every link has an accessible name, and every drawing is hidden from screen readers (all are decorative)', () => {
    const links = Array.from(el().querySelectorAll('a'));
    const svgs = Array.from(el().querySelectorAll('svg'));

    expect(links.length).toBeGreaterThan(0);
    links.forEach((a) => expect((a.getAttribute('aria-label') ?? a.textContent ?? '').trim()).not.toBe(''));
    expect(svgs.length).toBeGreaterThan(0);
    svgs.forEach((svg) => expect(svg.getAttribute('aria-hidden')).toBe('true'));
  });

  it('has a single h1, then one h2 per section, in the order of the design', () => {
    expect(el().querySelectorAll('h1').length).toBe(1);
    expect(Array.from(el().querySelectorAll('h2')).map((h) => h.textContent?.trim())).toEqual([
      'HOW A CASE WORKS',
      'WRITE YOUR OWN',
      'YOUR RECORD',
    ]);
  });
});
