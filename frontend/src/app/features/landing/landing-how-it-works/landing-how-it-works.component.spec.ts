import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LandingHowItWorksComponent } from './landing-how-it-works.component';

describe('LandingHowItWorksComponent', () => {
  let fixture: ComponentFixture<LandingHowItWorksComponent>;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(LandingHowItWorksComponent);
    fixture.detectChanges();
  });

  it('has the heading of the design', () => {
    expect(el().querySelector('h2')?.textContent?.trim()).toBe('HOW A CASE WORKS');
  });

  it('lists the four steps in order, with the copy of the design', () => {
    const steps = Array.from(el().querySelectorAll('ol.steps > li')).map((li) => [
      li.querySelector('.number')?.textContent?.trim(),
      li.querySelector('h3')?.textContent?.trim(),
      li.querySelector('p')?.textContent?.trim(),
    ]);

    expect(steps).toEqual([
      ['01', 'Read the file', 'Suspects, their statements and the scene, laid out like a real case file.'],
      ['02', 'Examine the evidence', 'Documents and photos, each one a possible lie waiting to be caught.'],
      ['03', 'Pin it to the wall', 'Drag notes onto your private board and tie clues together with red string.'],
      ['04', 'Name the culprit', 'Present the evidence, then accuse. You only get a few attempts.'],
    ]);
  });

  it('is a real list (the drawn numbers are hidden from screen readers, the list numbers the steps)', () => {
    expect(el().querySelector('ol.steps')?.getAttribute('role')).toBe('list');
    expect(el().querySelectorAll('.number[aria-hidden="true"]').length).toBe(4);
  });
});
