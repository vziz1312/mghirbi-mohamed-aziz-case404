import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SolvedCase } from '../../../core/models/profile.model';
import { SolvedListComponent } from './solved-list.component';

const solved: SolvedCase[] = [
  { caseId: 3, title: 'Cold Ledger', difficulty: 'HARD', pointsEarned: 30, solvedAt: '2026-11-28T08:30:00Z' },
  { caseId: 1, title: 'The Last Photograph', difficulty: 'EASY', pointsEarned: 7, solvedAt: '2025-12-03T23:45:00Z' },
];

describe('SolvedListComponent', () => {
  let fixture: ComponentFixture<SolvedListComponent>;
  const el = () => fixture.nativeElement as HTMLElement;
  const rows = () => Array.from(el().querySelectorAll<HTMLElement>('li.row'));

  function show(list: SolvedCase[]) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(SolvedListComponent);
    fixture.componentRef.setInput('solved', list);
    fixture.componentRef.setInput('today', '2026-11-29');
    fixture.detectChanges();
  }

  it('a title typed by a user wraps anywhere, so a very long word cannot overflow its row', () => {
    show([{ ...solved[0], title: 'A'.repeat(120) }]);
    const css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');

    expect(css).toMatch(/\.name[^{]*\{[^}]*overflow-wrap\s*:\s*anywhere/);
  });

  it('has a "Cases solved" heading and says the most recent comes first', () => {
    show(solved);

    expect(el().querySelector('h2')?.textContent).toContain('Cases solved');
    expect(el().querySelector('.head .label')?.textContent).toContain('Most recent first');
  });

  it('lists the cases in the order it was given', () => {
    show(solved);

    expect(rows().map((r) => r.querySelector('.name')?.textContent?.trim())).toEqual(['Cold Ledger', 'The Last Photograph']);
  });

  it('links each title to its case file', () => {
    show(solved);

    const link = rows()[0].querySelector('a.name') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/cases/3');
  });

  it('shows the difficulty tag and the points of that solve', () => {
    show(solved);

    expect(rows()[0].querySelector('app-difficulty-tag')?.textContent?.toLowerCase()).toContain('hard');
    expect(rows()[0].querySelector('.points')?.textContent?.trim()).toBe('+30 pts');
    expect(rows()[1].querySelector('.points')?.textContent?.trim()).toBe('+7 pts');
  });

  it('shows the UTC day of the solve, with the year only when it is not this year', () => {
    show(solved);

    const first = rows()[0].querySelector('time') as HTMLTimeElement;
    expect(first.textContent?.trim()).toBe('28 Nov');
    expect(first.getAttribute('datetime')).toBe('2026-11-28');
    // 23:45 UTC on 3 Dec stays on 3 Dec, whatever the browser's time zone is
    expect(rows()[1].querySelector('time')?.textContent?.trim()).toBe('3 Dec 2025');
  });

  it('says so, with a link to the archive, when nothing is solved yet', () => {
    show([]);

    expect(rows().length).toBe(0);
    expect(el().textContent).toContain('No case solved yet');
    expect((el().querySelector('.muted a') as HTMLAnchorElement).getAttribute('href')).toBe('/cases');
  });

  it('never uses the error style: a solve is not a problem', () => {
    show(solved);

    expect(el().querySelector('.error, .notice')).toBeNull();
  });
});
