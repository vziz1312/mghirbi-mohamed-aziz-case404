import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CaseFile } from '../../../core/models/case-file.model';
import { CaseCardComponent, PlayerStatus } from './case-card.component';

const made = (overrides: Partial<CaseFile> = {}): CaseFile => ({
  id: 7, code: '102', title: 'The Last Photograph', category: 'Homicide', difficulty: 'MEDIUM', status: 'OPEN',
  location: 'Studio Moreau, Paris', incidentDate: '2026-10-30', victimName: 'Arthur Moreau', description: null,
  suspectCount: 3, evidenceCount: 4, authorUsername: null, playable: true, ...overrides,
});

describe('CaseCardComponent', () => {
  function render(overrides: Partial<CaseFile> = {}, status: PlayerStatus | null = null): HTMLElement {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(CaseCardComponent);
    fixture.componentRef.setInput('caseFile', made(overrides));
    fixture.componentRef.setInput('status', status);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim();
  const css = () => Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');

  it('is an article with the case code, the title as an h2 and the counts', () => {
    const el = render();

    expect(el.querySelector('article')).not.toBeNull();
    expect(text(el.querySelector('.code'))).toBe('CASE/102');
    expect(text(el.querySelector('h2'))).toBe('The Last Photograph');
    expect(text(el.querySelector('.counts'))).toBe('3 suspects · 4 evidence');
  });

  it('says "1 suspect" for a single suspect', () => {
    expect(text(render({ suspectCount: 1, evidenceCount: 1 }).querySelector('.counts'))).toBe('1 suspect · 1 evidence');
  });

  it('links to the case file, with the case title in the name of the link', () => {
    const link = render().querySelector('a')!;
    // What a screen reader says: the text without the parts hidden from it (the arrow)
    const spoken = link.cloneNode(true) as HTMLElement;
    spoken.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => hidden.remove());

    expect(link.getAttribute('href')).toBe('/cases/7');
    expect(text(spoken)).toBe('Open file: The Last Photograph');
    expect(link.textContent).toContain('→');
  });

  it('has exactly one interactive element, so nothing is nested', () => {
    const el = render({ playable: false }, 'SOLVED');

    expect(el.querySelectorAll('a, button, input, select, textarea, [tabindex]').length).toBe(1);
  });

  it('gives the link a visible focus outline', () => {
    render();

    expect(css()).toMatch(/\.open[^{]*:focus-visible[^{]*\{[^}]*outline\s*:\s*2px solid var\(--brass\)/);
  });

  const labels: [PlayerStatus, string][] = [
    ['SOLVED', 'Solved'],
    ['NOT_SOLVED', 'Not solved'],
    ['SIGNED_OUT', 'Sign in to track'],
    ['OWN', 'Your case'],
  ];
  for (const [status, label] of labels) {
    it(`labels the status ${status} as "${label}"`, () => {
      expect(text(render({}, status).querySelector('.status'))).toBe(label);
    });
  }

  it('shows no status label when the status is not known', () => {
    expect(render({}, null).querySelector('.status')).toBeNull();
  });

  it('shows no progress bar: there is no data for one', () => {
    expect(render({}, 'SOLVED').querySelector('progress, [role="progressbar"]')).toBeNull();
  });

  it('asks for the catalog colours on the difficulty tag of a hard case', () => {
    const tag = render({ difficulty: 'HARD' }).querySelector('app-difficulty-tag .tag')!;

    expect(tag.classList.contains('toned')).toBe(true);
    expect(tag.getAttribute('data-difficulty')).toBe('HARD');
  });

  it('shows the Draft tag only on a case that is not playable', () => {
    expect(text(render({ playable: false }).querySelector('app-draft-tag'))).toContain('Draft');
    TestBed.resetTestingModule();
    expect(render({ playable: true }).querySelector('app-draft-tag')).toBeNull();
  });

  it('puts the class user-title on the title, so a long title wraps', () => {
    const title = render({ title: 'A'.repeat(120) }).querySelector('h2')!;

    expect(title.classList.contains('user-title')).toBe(true);
  });

  it('shows the author, or the team name when there is none', () => {
    expect(text(render({ authorUsername: 'nora' }).querySelector('.author'))).toBe('Case by nora');
    TestBed.resetTestingModule();
    expect(text(render({ authorUsername: null }).querySelector('.author'))).toBe('Case by CASE/404 team');
  });
});
