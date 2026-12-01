import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CaseFile } from '../../../core/models/case-file.model';
import { CaseListComponent } from './case-list.component';

const made = (overrides: Partial<CaseFile> = {}): CaseFile => ({
  id: 1, code: '001', title: 'The Last Photograph', category: 'Homicide', difficulty: 'MEDIUM', status: 'OPEN',
  location: 'Studio Moreau, Paris', incidentDate: '2026-10-30', victimName: 'Arthur Moreau', description: null,
  suspectCount: 2, evidenceCount: 2, authorUsername: null, playable: true, ...overrides,
});

describe('CaseListComponent', () => {
  let fixture: ComponentFixture<CaseListComponent>;
  let http: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;
  const rows = () => Array.from(el().querySelectorAll<HTMLElement>('tbody tr'));

  /** Opens the page and answers GET /api/cases with the given cases. */
  function show(cases: CaseFile[]) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CaseListComponent);
    fixture.detectChanges();
    http.expectOne('/api/cases').flush(cases);
    fixture.detectChanges();
  }

  afterEach(() => http.verify());

  it('a title typed by a user wraps anywhere, so a very long word cannot widen the table', () => {
    show([made({ title: 'A'.repeat(120) })]);
    const css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');

    expect(css).toMatch(/\.title[^{]*\{[^}]*overflow-wrap\s*:\s*anywhere/);
  });

  it('lists the cases with their title and reference', () => {
    show([made()]);

    expect(rows().length).toBe(1);
    expect(rows()[0].textContent).toContain('The Last Photograph');
    expect(rows()[0].textContent).toContain('CASE/001');
  });

  it('shows a Draft tag under the title of a case that is not playable', () => {
    show([made({ playable: false })]);

    expect(rows()[0].querySelector('app-draft-tag')?.textContent).toContain('Draft');
  });

  it('shows no Draft tag on a playable case', () => {
    show([made({ playable: true })]);

    expect(el().querySelector('app-draft-tag')).toBeNull();
  });

  it('tags only the drafts when playable and draft cases are mixed', () => {
    show([made({ id: 1, title: 'Finished one' }), made({ id: 2, title: 'Unfinished one', playable: false })]);

    expect(rows()[0].querySelector('app-draft-tag')).toBeNull();
    expect(rows()[1].querySelector('app-draft-tag')).not.toBeNull();
  });

  const authorLine = (row: HTMLElement) => row.querySelector('.author')?.textContent?.trim();

  it('shows "Case by nora" under the title of a case written by nora', () => {
    show([made({ authorUsername: 'nora' })]);

    expect(authorLine(rows()[0])).toBe('Case by nora');
  });

  it('shows "Case by CASE/404 team" when the author is null', () => {
    show([made({ authorUsername: null })]);

    expect(authorLine(rows()[0])).toBe('Case by CASE/404 team');
    expect(rows()[0].textContent).not.toContain('null');
    expect(rows()[0].textContent).not.toContain('unknown');
  });

  it('shows "Case by CASE/404 team" when the author field is missing from the JSON', () => {
    // The API may leave the field out; a cast is needed because the type says it is always there
    const noField = made() as Partial<CaseFile>;
    delete noField.authorUsername;
    show([noField as CaseFile]);

    expect(authorLine(rows()[0])).toBe('Case by CASE/404 team');
    expect(rows()[0].textContent).not.toContain('undefined');
    expect(rows()[0].textContent).not.toContain('unknown');
  });

  it('falls back to the team name when the author is an empty string', () => {
    show([made({ authorUsername: '' })]);

    expect(authorLine(rows()[0])).toBe('Case by CASE/404 team');
  });

  it('shows the right author line on each row of a mixed list', () => {
    show([
      made({ id: 1, authorUsername: 'nora' }),
      made({ id: 2, authorUsername: null }),
      made({ id: 3, authorUsername: 'holmes' }),
    ]);

    expect(rows().map(authorLine)).toEqual(['Case by nora', 'Case by CASE/404 team', 'Case by holmes']);
  });

  it('puts the author line after the Draft tag and before the victim and place line', () => {
    show([made({ playable: false, authorUsername: 'nora' })]);

    const cell = rows()[0].querySelectorAll('td')[1];
    const order = Array.from(cell.children).map((child) => child.tagName === 'APP-DRAFT-TAG' ? 'draft' : child.className);
    expect(order).toEqual(['title', 'draft', 'author mono', 'sub']);
  });
});
