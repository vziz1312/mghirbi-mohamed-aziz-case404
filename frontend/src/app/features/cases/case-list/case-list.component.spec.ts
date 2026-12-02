import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { User } from '../../../core/models/auth.model';
import { CaseFile } from '../../../core/models/case-file.model';
import { Profile } from '../../../core/models/profile.model';
import { AuthService } from '../../../core/services/auth.service';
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
  const cards = () => Array.from(el().querySelectorAll<HTMLElement>('article'));

  /** Stands in for AuthService.currentUser: null = signed out (or not known yet). */
  const currentUser = signal<User | null>(null);
  /** Stands in for the stored token, which exists before /me has answered. */
  const hasToken = signal(false);
  const isLoggedIn = computed(() => hasToken() || currentUser() !== null);
  const nora = { username: 'nora' } as User;

  beforeEach(() => {
    currentUser.set(null);
    hasToken.set(false);
  });

  /** Opens the page and leaves GET /api/cases waiting for its answer. */
  function open() {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: AuthService, useValue: { currentUser, isLoggedIn } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CaseListComponent);
    fixture.detectChanges();
  }

  /** Opens the page and answers GET /api/cases with the given cases. */
  function show(cases: CaseFile[]) {
    open();
    http.expectOne('/api/cases').flush(cases);
    fixture.detectChanges();
  }

  afterEach(() => http.verify());

  it('a title typed by a user wraps anywhere, so a very long word cannot widen the page', () => {
    show([made({ title: 'A'.repeat(120) })]);
    const css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');

    expect(cards()[0].querySelector('h2')?.classList.contains('user-title')).toBe(true);
    expect(css).toMatch(/\.title[^{]*\{[^}]*overflow-wrap\s*:\s*anywhere/);
  });

  it('lists the cases with their title and reference', () => {
    show([made()]);

    expect(cards().length).toBe(1);
    expect(cards()[0].textContent).toContain('The Last Photograph');
    expect(cards()[0].textContent).toContain('CASE/001');
  });

  it('shows a Draft tag on the card of a case that is not playable', () => {
    show([made({ playable: false })]);

    expect(cards()[0].querySelector('app-draft-tag')?.textContent).toContain('Draft');
  });

  it('shows no Draft tag on a playable case', () => {
    show([made({ playable: true })]);

    expect(el().querySelector('app-draft-tag')).toBeNull();
  });

  it('tags only the drafts when playable and draft cases are mixed', () => {
    show([made({ id: 1, title: 'Finished one' }), made({ id: 2, title: 'Unfinished one', playable: false })]);

    expect(cards()[0].querySelector('app-draft-tag')).toBeNull();
    expect(cards()[1].querySelector('app-draft-tag')).not.toBeNull();
  });

  const authorLine = (card: HTMLElement) => card.querySelector('.author')?.textContent?.trim();

  it('shows "Case by nora" under the title of a case written by nora', () => {
    show([made({ authorUsername: 'nora' })]);

    expect(authorLine(cards()[0])).toBe('Case by nora');
  });

  it('shows "Case by CASE/404 team" when the author is null', () => {
    show([made({ authorUsername: null })]);

    expect(authorLine(cards()[0])).toBe('Case by CASE/404 team');
    expect(cards()[0].textContent).not.toContain('null');
    expect(cards()[0].textContent).not.toContain('unknown');
  });

  it('shows "Case by CASE/404 team" when the author field is missing from the JSON', () => {
    // The API may leave the field out; a cast is needed because the type says it is always there
    const noField = made() as Partial<CaseFile>;
    delete noField.authorUsername;
    show([noField as CaseFile]);

    expect(authorLine(cards()[0])).toBe('Case by CASE/404 team');
    expect(cards()[0].textContent).not.toContain('undefined');
    expect(cards()[0].textContent).not.toContain('unknown');
  });

  it('falls back to the team name when the author is an empty string', () => {
    show([made({ authorUsername: '' })]);

    expect(authorLine(cards()[0])).toBe('Case by CASE/404 team');
  });

  it('shows the right author line on each card of a mixed list', () => {
    show([
      made({ id: 1, authorUsername: 'nora' }),
      made({ id: 2, authorUsername: null }),
      made({ id: 3, authorUsername: 'holmes' }),
    ]);

    expect(cards().map(authorLine)).toEqual(['Case by nora', 'Case by CASE/404 team', 'Case by holmes']);
  });

  it('puts the author line after the Draft tag and before the counts line', () => {
    show([made({ playable: false, authorUsername: 'nora' })]);

    const order = Array.from(cards()[0].children).map((child) =>
      child.tagName === 'APP-DRAFT-TAG' ? 'draft' : child.classList[0],
    );
    expect(order).toEqual(['top', 'title', 'draft', 'author', 'counts', 'bottom']);
  });

  // ---- page head, search and chips ----

  const titles = () => cards().map((card) => card.querySelector('.title')?.textContent?.trim());
  const chip = (label: string) =>
    Array.from(el().querySelectorAll<HTMLButtonElement>('.chip')).find((b) => b.textContent?.trim() === label);
  const press = (label: string) => {
    chip(label)!.click();
    fixture.detectChanges();
  };
  const type = (text: string) => {
    const input = el().querySelector<HTMLInputElement>('input[type="search"]')!;
    input.value = text;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  /** Answers the profile request: the signed-in player solved these case ids. */
  const answerProfile = (...ids: number[]) => {
    http.expectOne('/api/users/me/profile').flush({ solved: ids.map((caseId) => ({ caseId })) } as Profile);
    fixture.detectChanges();
  };
  const three = () => [
    made({ id: 1, code: '001', title: 'Alpha', difficulty: 'EASY', victimName: 'Ann', location: 'Paris', category: 'Theft' }),
    made({ id: 2, code: '002', title: 'Bravo', difficulty: 'MEDIUM', victimName: 'Bob', location: 'Lyon', category: 'Fraud' }),
    made({ id: 3, code: '003', title: 'Charlie', difficulty: 'HARD', victimName: 'Cleo', location: 'Nice', category: 'Arson' }),
  ];

  it('has the page head of the mockup', () => {
    show(three());

    expect(el().querySelector('.eyebrow')?.textContent).toContain('The archive');
    expect(el().querySelector('h1')?.textContent).toContain('Cases on file.');
  });

  it('gives the search field a hidden label for screen readers', () => {
    show(three());

    const input = el().querySelector<HTMLInputElement>('input[type="search"]')!;
    expect(input.labels?.[0]?.textContent?.trim()).toBe('Search cases');
    expect(input.labels?.[0]?.classList.contains('visually-hidden')).toBe(true);
    expect(input.placeholder).toBe('Search cases…');
  });

  it('searches the title, code, category, location and victim name, ignoring case and outer spaces', () => {
    show(three());

    for (const [text, found] of [['  BRAV ', 'Bravo'], ['003', 'Charlie'], ['theft', 'Alpha'], ['lyon', 'Bravo'], ['cleo', 'Charlie']]) {
      type(text);
      expect(titles()).toEqual([found]);
    }
  });

  it('says so when nothing matches the search', () => {
    show(three());
    type('zzz');

    expect(cards().length).toBe(0);
    expect(el().querySelector('.state.empty')?.textContent).toContain('No case matches these filters.');
  });

  it('filters by difficulty chip, and All brings everything back', () => {
    show(three());

    press('Easy');
    expect(titles()).toEqual(['Alpha']);
    press('Medium');
    expect(titles()).toEqual(['Bravo']);
    press('Hard');
    expect(titles()).toEqual(['Charlie']);
    expect(chip('Hard')?.getAttribute('aria-pressed')).toBe('true');
    press('All');
    expect(titles()).toEqual(['Alpha', 'Bravo', 'Charlie']);
  });

  it('combines the chip and the search: both must match', () => {
    show(three());

    press('Easy');
    type('bravo');
    expect(titles()).toEqual([]);

    press('Medium');
    expect(titles()).toEqual(['Bravo']);
  });

  it('signed out: asks for no profile and shows no Solved chips', () => {
    show(three());

    http.expectNone('/api/users/me/profile');
    expect(chip('Solved')).toBeUndefined();
    expect(chip('Not solved')).toBeUndefined();
  });

  it('signed in: shows no Solved chips until the profile has answered', () => {
    currentUser.set(nora);
    show(three());

    expect(chip('Solved')).toBeUndefined();
    answerProfile();
    expect(chip('Solved')).toBeDefined();
  });

  it('asks for the profile only once the user becomes known', () => {
    show(three());
    http.expectNone('/api/users/me/profile');

    currentUser.set(nora);
    fixture.detectChanges();

    answerProfile(2);
    expect(chip('Solved')).toBeDefined();
  });

  it('filters Solved and Not solved with the solved cases of the profile', () => {
    currentUser.set(nora);
    show(three());
    answerProfile(2);

    press('Solved');
    expect(titles()).toEqual(['Bravo']);
    press('Not solved');
    expect(titles()).toEqual(['Alpha', 'Charlie']);
  });

  it('combines the Solved chip and the search', () => {
    currentUser.set(nora);
    show(three());
    answerProfile(1, 2);

    press('Solved');
    type('bravo');

    expect(titles()).toEqual(['Bravo']);
  });

  it('keeps the catalog and hides the Solved chips when the profile fails', () => {
    currentUser.set(nora);
    show(three());

    http.expectOne('/api/users/me/profile').flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(titles()).toEqual(['Alpha', 'Bravo', 'Charlie']);
    expect(chip('Solved')).toBeUndefined();
    expect(el().querySelector('[role="alert"]')).toBeNull();
  });

  it('goes back to All when the user signs out while Solved is on', () => {
    currentUser.set(nora);
    show(three());
    answerProfile(2);
    press('Solved');

    currentUser.set(null);
    fixture.detectChanges();

    expect(titles()).toEqual(['Alpha', 'Bravo', 'Charlie']);
    expect(chip('All')?.getAttribute('aria-pressed')).toBe('true');
    expect(chip('Solved')).toBeUndefined();
  });

  // ---- grid, player status and the page states ----

  const statusLabels = () => cards().map((card) => card.querySelector('.status')?.textContent?.trim() ?? null);

  it('shows one card per case in a grid, and no table', () => {
    show(three());

    expect(el().querySelectorAll('.grid app-case-card').length).toBe(3);
    expect(el().querySelector('table')).toBeNull();
  });

  it('lets the grid columns shrink under 300px on a narrow screen', () => {
    show(three());
    const css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');

    expect(css).toMatch(/minmax\(min\(300px,\s*100%\),\s*1fr\)/);
  });

  it('signed out: every card says "Sign in to track"', () => {
    show(three());

    expect(statusLabels()).toEqual(['Sign in to track', 'Sign in to track', 'Sign in to track']);
  });

  it('signed in: says Solved, Not solved, or Your case', () => {
    currentUser.set(nora);
    show([made({ id: 1 }), made({ id: 2 }), made({ id: 3, authorUsername: 'nora' })]);
    answerProfile(2);

    expect(statusLabels()).toEqual(['Not solved', 'Solved', 'Your case']);
  });

  it('shows no label while a stored login is still being checked', () => {
    hasToken.set(true);
    show(three());

    expect(statusLabels()).toEqual([null, null, null]);
  });

  it('shows no Solved or Not solved label when the profile fails', () => {
    currentUser.set(nora);
    show([made({ id: 1 }), made({ id: 2, authorUsername: 'nora' })]);

    http.expectOne('/api/users/me/profile').flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(statusLabels()).toEqual([null, 'Your case']);
  });

  it('says it is loading while the cases are on their way', () => {
    open();

    expect(el().querySelector('.state.loading[role="status"]')?.textContent).toContain('Pulling files from the archive…');
    expect(cards().length).toBe(0);
    http.expectOne('/api/cases').flush([]);
  });

  it('shows the error as an alert, and no card', () => {
    open();
    http.expectOne('/api/cases').flush({ detail: 'The archive is closed' }, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(el().querySelector('.state.error[role="alert"]')?.textContent).toContain('The archive is closed');
    expect(cards().length).toBe(0);
  });

  it('says the archive is empty when there is no case at all', () => {
    show([]);

    expect(el().querySelector('.state.empty')?.textContent).toContain('The archive is empty. Open your first case.');
  });
});
