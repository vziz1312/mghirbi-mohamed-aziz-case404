import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LandingWriteYourOwnComponent } from './landing-write-your-own.component';

describe('LandingWriteYourOwnComponent', () => {
  let fixture: ComponentFixture<LandingWriteYourOwnComponent>;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(LandingWriteYourOwnComponent);
    fixture.detectChanges();
  });

  it('has the heading and the paragraph, with no "publish" step the backend does not have', () => {
    const text = el().querySelector('.intro p')?.textContent?.replace(/\s+/g, ' ').trim();

    expect(el().querySelector('h2')?.textContent?.trim()).toBe('WRITE YOUR OWN');
    expect(text).toBe(
      'Anyone can author a case: build the suspects, write what they say, add the evidence and save the solution. ' +
        'Mark the contradictions you planted, and the case opens to solvers as soon as it is playable.',
    );
    expect(text).not.toMatch(/publish/i);
  });

  it('lists the three playable requirements of the backend rule, each with a hidden check mark', () => {
    const items = Array.from(el().querySelectorAll('.needs li'));

    expect(el().querySelector('h3')?.textContent?.trim()).toBe('PLAYABLE WHEN IT HAS');
    expect(items.map((li) => li.textContent?.trim())).toEqual([
      'At least two suspects',
      'At least two pieces of evidence',
      'A saved solution',
    ]);
    expect(items.every((li) => li.querySelector('svg[aria-hidden="true"]') !== null)).toBe(true);
  });

  it('draws the check marks with currentColor, not a hard-coded colour', () => {
    expect(el().querySelector('.needs svg')?.getAttribute('stroke')).toBe('currentColor');
  });
});
