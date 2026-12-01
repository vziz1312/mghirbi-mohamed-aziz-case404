import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LandingWallComponent } from './landing-wall.component';

describe('LandingWallComponent', () => {
  let fixture: ComponentFixture<LandingWallComponent>;
  const svg = () => (fixture.nativeElement as HTMLElement).querySelector('svg') as SVGElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(LandingWallComponent);
    fixture.detectChanges();
  });

  it('is decorative: hidden from screen readers and not focusable', () => {
    expect(svg().getAttribute('aria-hidden')).toBe('true');
    expect(svg().getAttribute('focusable')).toBe('false');
    expect(svg().hasAttribute('role')).toBe(false);
  });

  it('draws four strings, four notes (two statements, two evidence cards) and four pins', () => {
    expect(svg().querySelectorAll('path.string').length).toBe(4);
    expect(svg().querySelectorAll('g.note').length).toBe(4);
    expect(svg().querySelectorAll('g.note.evidence').length).toBe(2);
    expect(svg().querySelectorAll('circle.pin').length).toBe(4);
  });

  it('places each note text relative to its card, as in the design', () => {
    const first = svg().querySelector('g.note') as SVGElement;

    expect(first.querySelector('rect')?.getAttribute('x')).toBe('40');
    expect(first.querySelector('text.label')?.getAttribute('x')).toBe('52');
    expect(first.querySelector('text.label')?.getAttribute('y')).toBe('84');
    expect(first.querySelector('text.text')?.textContent).toBe('“I was home all night.”');
  });

  it('shows sample text only: no digits other than the E03 and E07 evidence tags, so no fake statistics', () => {
    const digits = (svg().textContent ?? '').match(/\d+/g);

    // "Suspect 1", "E03", "Suspect 2", "E07": the order the notes are drawn in
    expect(digits).toEqual(['1', '03', '2', '07']);
  });

  it('has no hard-coded colour in its markup: colours come from the scss tokens', () => {
    expect(svg().outerHTML).not.toMatch(/#[0-9a-fA-F]{3,6}|rgb|fill="|stroke="/);
  });
});
