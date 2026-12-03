import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CaseFile } from '../../core/models/case-file.model';
import { Profile, SolvedCase } from '../../core/models/profile.model';
import { AuthService } from '../../core/services/auth.service';
import { CLOCK } from './dashboard-data';
import { DashboardComponent } from './dashboard.component';

const CASES = '/api/cases';
const PROFILE = '/api/users/me/profile';
const MINE = '/api/cases/mine';

const made = (id: number, overrides: Partial<CaseFile> = {}): CaseFile => ({
  id,
  code: `00${id}`,
  title: `Case number ${id}`,
  category: 'Homicide',
  difficulty: 'EASY',
  status: 'OPEN',
  location: 'Paris',
  incidentDate: '2026-10-30',
  victimName: 'A. Moreau',
  description: null,
  suspectCount: 2,
  evidenceCount: 3,
  authorUsername: null,
  playable: true,
  ...overrides,
});

const solve = (caseId: number, day: string): SolvedCase => ({
  caseId,
  title: `Solved ${caseId}`,
  difficulty: 'EASY',
  pointsEarned: 10,
  solvedAt: `${day}T10:00:00Z`,
});

const profileOf = (overrides: Partial<Profile> = {}): Profile => ({
  username: 'sara',
  totalPoints: 0,
  solvedCount: 0,
  createdCount: 0,
  solved: [],
  activity: [],
  ...overrides,
});

/** Case 1 is solved, case 2 is not, case 3 was written by sara. */
const ARCHIVE = [made(1), made(2), made(3, { authorUsername: 'sara' })];

const ACTIVE = profileOf({
  totalPoints: 50,
  solvedCount: 5,
  createdCount: 1,
  solved: [
    solve(1, '2026-12-03'),
    solve(11, '2026-11-27'),
    solve(12, '2026-11-26'),
    solve(13, '2026-11-02'),
    solve(14, '2026-10-01'),
  ],
  activity: [
    { date: '2026-10-01', count: 1 },
    { date: '2026-11-02', count: 1 },
    { date: '2026-11-26', count: 1 },
    { date: '2026-11-27', count: 1 }, // first day of the last 7 (today is 2026-12-03)
    { date: '2026-12-03', count: 1 },
  ],
});

describe('DashboardComponent', () => {
  let fixture: ComponentFixture<DashboardComponent>;
  let http: HttpTestingController;
  const token = signal<string | null>(null);
  const restoring = signal(false);

  const el = () => fixture.nativeElement as HTMLElement;
  const text = (selector: string) => el().querySelector(selector)?.textContent?.trim() ?? null;
  const texts = (selector: string) =>
    Array.from(el().querySelectorAll(selector)).map((node) => node.textContent?.trim());
  const button = (selector: string) =>
    el().querySelector(`${selector} button`) as HTMLButtonElement;
  const flushError = (url: string) =>
    http.expectOne(url).flush(null, { status: 500, statusText: 'Server Error' });

  /** Opens the page, signed in or not. The requests are left unanswered. */
  function open(signedIn: boolean, checkingToken = false) {
    token.set(signedIn ? 'a-token' : null);
    restoring.set(checkingToken);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        // Thursday 3 December 2026
        { provide: CLOCK, useValue: () => new Date('2026-12-03T12:00:00Z') },
        {
          provide: AuthService,
          useValue: { token, restoring, isLoggedIn: computed(() => token() !== null) },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
  }

  function answer(url: string, body: object) {
    http.expectOne(url).flush(body);
    fixture.detectChanges();
  }

  afterEach(() => http.verify());

  it('signed out: archive figures, cases to try and a sign-in link, with no personal request', () => {
    open(false);
    answer(CASES, ARCHIVE);

    http.expectNone(PROFILE);
    http.expectNone(MINE);
    expect(texts('h1')).toEqual(['The desk, at a glance.']);
    expect(text('app-dashboard-hero .label')).toBe('Bureau overview · Thursday');
    expect(texts('app-dashboard-stats dt')).toEqual([
      'Cases on file',
      'Still active',
      'Suspects',
      'Evidence items',
    ]);
    expect(texts('app-dashboard-stats .value')).toEqual(['3', '3', '6', '9']);
    expect(text('.to-play h2')).toBe('Cases to try');
    expect(el().querySelectorAll('.to-play .row').length).toBe(3);
    expect(el().querySelector('.sign-in a')?.getAttribute('href')).toBe(
      '/login?returnUrl=%2Fdashboard',
    );
    expect(el().querySelector('app-activity-heatmap')).toBeNull();
    expect(el().querySelector('table')).toBeNull();
  });

  it('asks for personal data only once the stored token has been checked', () => {
    open(true, true);
    answer(CASES, ARCHIVE);

    http.expectNone(PROFILE);
    http.expectNone(MINE);
    expect(el().querySelector('app-unsolved-cases')).toBeNull();

    restoring.set(false);
    fixture.detectChanges();
    answer(PROFILE, ACTIVE);
    answer(MINE, []);

    expect(texts('.to-play .name')).toEqual(['Case number 2']);
  });

  it('new user: zeros, an empty state in every block and no "back"', () => {
    open(true);
    answer(CASES, []);
    answer(PROFILE, profileOf());
    answer(MINE, []);

    expect(texts('h1')).toEqual(['Welcome, detective.']);
    expect(texts('app-dashboard-stats .value')).toEqual(['0', '0', '0', '0']);
    expect(el().textContent).toContain('Solve one case a day to turn the board red.');
    expect(el().textContent).toContain('No playable case to try yet.');
    expect(el().textContent).toContain('No case solved yet.');
    expect(el().textContent).toContain('You have not written a case yet.');
    // one h2 per section: figures, activity, not solved, solved, created
    expect(el().querySelectorAll('h2').length).toBe(5);
  });

  it('active user: real figures, the latest 4 solves and only unsolved cases of others', () => {
    open(true);
    answer(CASES, ARCHIVE);
    answer(PROFILE, ACTIVE);
    answer(MINE, [made(3, { authorUsername: 'sara' })]);

    expect(texts('h1')).toEqual(['Welcome back, detective.']);
    expect(texts('app-dashboard-stats dt')).toEqual([
      'Cases solved',
      'Last 7 days',
      'Points',
      'Cases written',
    ]);
    expect(texts('app-dashboard-stats .value')).toEqual(['5', '2', '50', '1']);
    expect(texts('.to-play .name')).toEqual(['Case number 2']);
    expect(el().querySelector('.to-play .name')?.classList).toContain('user-title');
    expect(texts('.recent .name')).toEqual(['Solved 1', 'Solved 11', 'Solved 12', 'Solved 13']);
    expect(texts('.created .name')).toEqual(['Case number 3']);
    expect(el().querySelector('app-activity-heatmap')).not.toBeNull();
    expect(el().querySelector('.sign-in')).toBeNull();
  });

  it('profile failing: no case is claimed unsolved, the rest stays, and retry brings it back', () => {
    open(true);
    answer(CASES, ARCHIVE);
    flushError(PROFILE);
    answer(MINE, [made(3, { authorUsername: 'sara' })]);

    expect(el().querySelector('.profile-error [role="alert"]')).not.toBeNull();
    expect(el().querySelector('app-unsolved-cases')).toBeNull();
    expect(el().querySelector('.to-play .row')).toBeNull();
    expect(el().textContent).toContain('We cannot tell which cases you have solved.');
    expect(texts('.created .name')).toEqual(['Case number 3']);

    button('.profile-error').click();
    fixture.detectChanges();
    answer(PROFILE, ACTIVE);

    expect(el().querySelector('.profile-error')).toBeNull();
    expect(texts('.to-play .name')).toEqual(['Case number 2']);
  });

  it('created cases failing: only that block shows the error, and its retry asks again', () => {
    open(true);
    answer(CASES, ARCHIVE);
    answer(PROFILE, ACTIVE);
    flushError(MINE);
    fixture.detectChanges();

    expect(el().querySelectorAll('[role="alert"]').length).toBe(1);
    expect(el().querySelector('.created [role="alert"]')).not.toBeNull();
    expect(texts('.to-play .name')).toEqual(['Case number 2']);

    button('.created').click();
    fixture.detectChanges();
    answer(MINE, []);

    expect(el().querySelector('[role="alert"]')).toBeNull();
    expect(el().textContent).toContain('You have not written a case yet.');
  });

  it('case list failing: its own error and retry, signed in', () => {
    open(true);
    flushError(CASES);
    answer(PROFILE, ACTIVE);
    answer(MINE, []);

    expect(el().querySelectorAll('[role="alert"]').length).toBe(1);
    expect(el().querySelector('.to-play app-unsolved-cases')).toBeNull();
    expect(texts('app-dashboard-stats .value')).toEqual(['5', '2', '50', '1']);

    button('.to-play').click();
    fixture.detectChanges();
    answer(CASES, ARCHIVE);

    expect(texts('.to-play .name')).toEqual(['Case number 2']);
  });

  it('case list failing, signed out: no figures are made up, and retry brings them', () => {
    open(false);
    flushError(CASES);
    fixture.detectChanges();

    expect(el().querySelectorAll('[role="alert"]').length).toBe(1);
    expect(el().querySelector('app-dashboard-stats')).toBeNull();

    button('.figures').click();
    fixture.detectChanges();
    answer(CASES, ARCHIVE);

    expect(texts('app-dashboard-stats .value')).toEqual(['3', '3', '6', '9']);
  });
});
