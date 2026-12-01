import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LandingHeroComponent } from './landing-hero.component';

describe('LandingHeroComponent', () => {
  let fixture: ComponentFixture<LandingHeroComponent>;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(LandingHeroComponent);
    fixture.detectChanges();
  });

  it('has exactly one h1, with the two lines of the design', () => {
    const h1s = el().querySelectorAll('h1');

    expect(h1s.length).toBe(1);
    const lines = Array.from(h1s[0].childNodes)
      .filter((n) => n.nodeType === Node.TEXT_NODE)
      .map((n) => n.textContent);
    expect(lines).toEqual(['OPEN THE FILE.', 'SOLVE THE CASE.']);
    expect(h1s[0].querySelectorAll('br').length).toBe(1);
  });

  it('has the eyebrow and the lead text of the design', () => {
    expect(el().querySelector('.eyebrow')?.textContent?.trim()).toBe('DETECTIVE CASE FILES');
    expect(el().querySelector('.lead')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Read the statements, examine the evidence, catch the contradictions and name the culprit. ' +
        'Then write a case of your own for other people to solve.',
    );
  });

  it('"Start investigating" goes to the case list and "Create a case" to the create route', () => {
    const primary = el().querySelector('a.primary') as HTMLAnchorElement;
    const secondary = el().querySelector('a.secondary') as HTMLAnchorElement;

    expect(primary.textContent?.trim()).toBe('Start investigating');
    expect(primary.getAttribute('href')).toBe('/cases');
    expect(secondary.textContent?.trim()).toBe('Create a case');
    expect(secondary.getAttribute('href')).toBe('/cases/new');
  });

  it('shows the wall drawing next to the copy', () => {
    expect(el().querySelector('.art app-landing-wall svg')).not.toBeNull();
  });
});
