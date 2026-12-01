import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CaseFile } from '../../../core/models/case-file.model';
import { LOADING, LoadState, failed, ready } from '../../../core/utils/load-state';
import { CreatedListComponent } from './created-list.component';

const made = (overrides: Partial<CaseFile> = {}): CaseFile => ({
  id: 4, code: '004', title: 'Salt on the Windowsill', category: 'Disappearance', difficulty: 'MEDIUM', status: 'OPEN',
  location: 'Sfax', incidentDate: '2026-09-12', victimName: 'Paul Girard', description: null,
  suspectCount: 5, evidenceCount: 6, authorUsername: 'nora', playable: true, ...overrides,
});

describe('CreatedListComponent', () => {
  let fixture: ComponentFixture<CreatedListComponent>;
  let retries: number;
  const el = () => fixture.nativeElement as HTMLElement;
  const rows = () => Array.from(el().querySelectorAll<HTMLElement>('li.row'));

  function show(state: LoadState<CaseFile[]>) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    retries = 0;
    fixture = TestBed.createComponent(CreatedListComponent);
    fixture.componentRef.setInput('state', state);
    fixture.componentInstance.retry.subscribe(() => retries++);
    fixture.detectChanges();
  }

  it('a title typed by a user wraps anywhere, so a very long word cannot overflow its row', () => {
    show(ready([made({ title: 'A'.repeat(120) })]));
    const css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');

    expect(css).toMatch(/\.name[^{]*\{[^}]*overflow-wrap\s*:\s*anywhere/);
  });

  it('has a "Cases created" heading', () => {
    show(ready([made()]));

    expect(el().querySelector('h2')?.textContent).toContain('Cases created');
  });

  it('shows a loading message while the cases load', () => {
    show(LOADING);

    expect(el().querySelector('[role="status"]')?.textContent).toContain('Opening your case files');
    expect(rows().length).toBe(0);
    expect(el().querySelector('.head .label')).toBeNull();
  });

  it('shows the failure and a Try again button that emits retry', () => {
    show(failed({ kind: 'unreachable', message: 'Cannot reach the archive server. Is the API running?' }));

    expect(el().querySelector('[role="alert"]')?.textContent).toContain('Cannot reach the archive server');
    (el().querySelector('button') as HTMLButtonElement).click();
    expect(retries).toBe(1);
  });

  it('says so, with a link to the new-case form, when the user has written nothing', () => {
    show(ready([]));

    expect(el().textContent).toContain('You have not written a case yet');
    expect((el().querySelector('.muted a') as HTMLAnchorElement).getAttribute('href')).toBe('/cases/new');
    expect(el().querySelector('.head .label')?.textContent).toContain('0 written');
  });

  it('counts the cases written', () => {
    show(ready([made(), made({ id: 5, title: 'Night Ferry' })]));

    expect(el().querySelector('.head .label')?.textContent).toContain('2 written');
    expect(rows().length).toBe(2);
  });

  it('links each title to the manager page of the case', () => {
    show(ready([made()]));

    expect((rows()[0].querySelector('a.name') as HTMLAnchorElement).getAttribute('href')).toBe('/cases/4/manage');
  });

  it('shows the file number, the category, the difficulty and the size of the case', () => {
    show(ready([made()]));

    const row = rows()[0];
    expect(row.querySelector('.ref')?.textContent).toContain('CASE/004');
    expect(row.querySelector('.ref')?.textContent).toContain('Disappearance');
    expect(row.querySelector('app-difficulty-tag')?.textContent?.toLowerCase()).toContain('medium');
    expect(row.querySelector('.meta')?.textContent).toContain('5 suspects');
    expect(row.querySelector('.meta')?.textContent).toContain('6 evidence');
  });

  it('says "1 suspect" in the singular', () => {
    show(ready([made({ suspectCount: 1 })]));

    expect(rows()[0].querySelector('.meta')?.textContent).toContain('1 suspect');
    expect(rows()[0].querySelector('.meta')?.textContent).not.toContain('1 suspects');
  });

  it('shows a Draft tag on a case that is not playable', () => {
    show(ready([made({ playable: false })]));

    expect(rows()[0].querySelector('app-draft-tag')?.textContent).toContain('Draft');
  });

  it('shows no Draft tag on a playable case', () => {
    show(ready([made({ playable: true })]));

    expect(el().querySelector('app-draft-tag')).toBeNull();
  });

  it('keeps the order it was given', () => {
    show(ready([made({ id: 9, title: 'Second' }), made({ id: 2, title: 'First' })]));

    expect(rows().map((r) => r.querySelector('.name')?.textContent?.trim())).toEqual(['Second', 'First']);
  });
});
