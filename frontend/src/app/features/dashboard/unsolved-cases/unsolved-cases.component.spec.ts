import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CaseFile } from '../../../core/models/case-file.model';
import { UnsolvedCasesComponent } from './unsolved-cases.component';

const made = (overrides: Partial<CaseFile> = {}): CaseFile => ({
  id: 7,
  code: '102',
  title: 'The Missing Signature',
  category: 'Fraud',
  difficulty: 'HARD',
  status: 'OPEN',
  location: 'Tunis',
  incidentDate: '2026-10-30',
  victimName: 'N. Ben Ali',
  description: null,
  suspectCount: 4,
  evidenceCount: 3,
  authorUsername: null,
  playable: true,
  ...overrides,
});

describe('UnsolvedCasesComponent', () => {
  function render(cases: CaseFile[], inputs: { signedIn?: boolean; anyOpen?: boolean } = {}) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(UnsolvedCasesComponent);
    fixture.componentRef.setInput('cases', cases);
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('lists a case with its reference, counts, difficulty and two links', () => {
    const el = render([made()], { signedIn: true, anyOpen: true });

    expect(el.querySelector('.ref')?.textContent).toBe('CASE/102');
    expect(el.querySelector('.meta')?.textContent).toBe('4 suspects · 3 evidence');
    expect(el.querySelector('app-difficulty-tag')?.textContent).toContain('Hard');
    expect(el.querySelector('.name')?.getAttribute('href')).toBe('/cases/7');
    expect(el.querySelector('.play')?.getAttribute('href')).toBe('/cases/7/investigate');
    expect(el.querySelector('.play')?.getAttribute('aria-label')).toBe(
      'Play The Missing Signature',
    );
  });

  it('says "Not solved yet" only to a signed-in player', () => {
    expect(render([made()], { signedIn: true }).querySelector('h2')?.textContent).toBe(
      'Not solved yet',
    );
    TestBed.resetTestingModule();
    expect(render([made()]).querySelector('h2')?.textContent).toBe('Cases to try');
  });

  it('says so when there is no case to play', () => {
    const el = render([]);

    expect(el.textContent).toContain('No playable case to try yet.');
    expect(el.querySelector('ul')).toBeNull();
    expect(el.querySelector('.all')?.getAttribute('href')).toBe('/cases');
  });

  it('says so when the player has solved them all', () => {
    const el = render([], { signedIn: true, anyOpen: true });

    expect(el.textContent).toContain('You have solved every case you can play.');
  });
});
