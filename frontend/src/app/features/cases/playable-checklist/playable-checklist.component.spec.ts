import { TestBed } from '@angular/core/testing';
import { PlayableChecklistComponent } from './playable-checklist.component';

interface Given {
  suspects?: number | null;
  evidence?: number | null;
  solution?: boolean | null;
  playable?: boolean;
}

describe('PlayableChecklistComponent', () => {
  /** By default: everything is there and the server says the case is playable. */
  function render(given: Given = {}): HTMLElement {
    const values = { suspects: 2, evidence: 2, solution: true, playable: true, ...given };
    const fixture = TestBed.createComponent(PlayableChecklistComponent);
    fixture.componentRef.setInput('suspectCount', values.suspects);
    fixture.componentRef.setInput('evidenceCount', values.evidence);
    fixture.componentRef.setInput('solutionSaved', values.solution);
    fixture.componentRef.setInput('playable', values.playable);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim();
  const rows = (el: HTMLElement) => Array.from(el.querySelectorAll('li'));
  const states = (el: HTMLElement) => rows(el).map((li) => li.getAttribute('data-state'));
  const labels = (el: HTMLElement) => rows(el).map((li) => text(li.querySelector('.text')));
  const glyphs = (el: HTMLElement) => rows(el).map((li) => text(li.querySelector('.glyph')));
  const spoken = (el: HTMLElement) => rows(el).map((li) => text(li.querySelector('.visually-hidden')));
  const verdict = (el: HTMLElement) => text(el.querySelector('.verdict'));

  const NOT_YET = 'This case becomes playable as soon as every item is done.';

  it('has one row per condition of PlayableRule, under its title', () => {
    const el = render();

    expect(text(el.querySelector('h2'))).toBe('Playable checklist');
    expect(labels(el)).toEqual(['2+ suspects (2 added)', '2+ evidence items (2 added)', 'Solution saved']);
  });

  it('all rows done: says so in text and mark, and the case is playable', () => {
    const el = render();

    expect(states(el)).toEqual(['done', 'done', 'done']);
    expect(spoken(el)).toEqual(['Done', 'Done', 'Done']);
    expect(glyphs(el)).toEqual(['✓', '✓', '✓']);
    expect(verdict(el)).toBe('This case is playable.');
  });

  it('with fewer than 2 suspects, only the suspect row is missing', () => {
    const el = render({ suspects: 1, playable: false });

    expect(states(el)).toEqual(['missing', 'done', 'done']);
    expect(spoken(el)).toEqual(['Missing', 'Done', 'Done']);
    expect(glyphs(el)[0]).toBe('✕');
    expect(labels(el)[0]).toBe('2+ suspects (1 added)');
    expect(verdict(el)).toBe(NOT_YET);
  });

  it('with fewer than 2 evidence items, only the evidence row is missing', () => {
    const el = render({ evidence: 1, playable: false });

    expect(states(el)).toEqual(['done', 'missing', 'done']);
    expect(spoken(el)).toEqual(['Done', 'Missing', 'Done']);
    expect(labels(el)[1]).toBe('2+ evidence items (1 added)');
    expect(verdict(el)).toBe(NOT_YET);
  });

  it('with no saved solution, only the solution row is missing', () => {
    const el = render({ solution: false, playable: false });

    expect(states(el)).toEqual(['done', 'done', 'missing']);
    expect(spoken(el)).toEqual(['Done', 'Done', 'Missing']);
    expect(verdict(el)).toBe(NOT_YET);
  });

  it('counts from zero, and keeps counting past the minimum', () => {
    expect(labels(render({ suspects: 0, evidence: 5, playable: false })).slice(0, 2))
      .toEqual(['2+ suspects (0 added)', '2+ evidence items (5 added)']);
  });

  it('hides the mark from screen readers: they hear Done or Missing instead', () => {
    const el = render({ suspects: 0, playable: false });

    expect(rows(el).every((li) => li.querySelector('.glyph')?.getAttribute('aria-hidden') === 'true')).toBe(true);
  });

  it('while the lists are not loaded, every row says "Checking…" and none claims Done or Missing', () => {
    const el = render({ suspects: null, evidence: null, solution: true, playable: true });

    expect(states(el)).toEqual(['checking', 'checking', 'checking']);
    expect(rows(el).map((li) => text(li.querySelector('.checking')))).toEqual(['Checking…', 'Checking…', 'Checking…']);
    expect(el.textContent).not.toContain('Done');
    expect(el.textContent).not.toContain('Missing');
    expect(el.textContent).not.toContain('added');
    expect(verdict(el)).toBe(NOT_YET);
  });

  it('while only one list is loaded, still claims nothing', () => {
    expect(states(render({ evidence: null }))).toEqual(['checking', 'checking', 'checking']);
  });

  it('while the solution is not loaded, only its row says "Checking…"', () => {
    const el = render({ solution: null, playable: false });

    expect(states(el)).toEqual(['done', 'done', 'checking']);
    expect(text(rows(el)[2].querySelector('.checking'))).toBe('Checking…');
  });

  it('does not say playable while a row is missing, even if the server flag is one answer behind', () => {
    expect(verdict(render({ suspects: 1, playable: true }))).toBe(NOT_YET);
  });

  it('does not say playable when the server says no, even with every row done', () => {
    expect(verdict(render({ playable: false }))).toBe(NOT_YET);
  });

  it('colours done in brass and missing in the readable red', () => {
    render();
    const css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');

    expect(css).toMatch(/\[data-state=.?done.?\][^{]*\{[^}]*color\s*:\s*var\(--brass\)/);
    expect(css).toMatch(/\[data-state=.?missing.?\][^{]*\{[^}]*color\s*:\s*var\(--stamp-text\)/);
  });
});
