import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { authGuard } from '../../core/guards/auth.guard';
import { CaseFile } from '../../core/models/case-file.model';
import { Profile } from '../../core/models/profile.model';
import { utcToday } from '../../core/utils/heatmap';
import { ProfileComponent } from './profile.component';

const PROFILE_URL = '/api/users/me/profile';
const MINE_URL = '/api/cases/mine';

const profile: Profile = {
  username: 'inspector_nova',
  totalPoints: 4820,
  solvedCount: 2,
  createdCount: 1,
  solved: [
    { caseId: 3, title: 'Cold Ledger', difficulty: 'HARD', pointsEarned: 30, solvedAt: '2026-11-28T08:30:00Z' },
    { caseId: 1, title: 'The Last Photograph', difficulty: 'EASY', pointsEarned: 10, solvedAt: '2026-11-03T09:00:00Z' },
  ],
  activity: [{ date: utcToday(), count: 2 }],
};

const made: CaseFile = {
  id: 4, code: '004', title: 'Salt on the Windowsill', category: 'Disappearance', difficulty: 'MEDIUM', status: 'OPEN',
  location: 'Sfax', incidentDate: '2026-09-12', victimName: 'Paul Girard', description: null,
  suspectCount: 5, evidenceCount: 6, authorUsername: 'inspector_nova', playable: true,
};

describe('profile route', () => {
  const route = routes.find((r) => r.path === 'profile');

  it('is behind authGuard, so a logged-out visitor goes to /login?returnUrl=...', () => {
    expect(route?.canActivate).toContain(authGuard);
  });

  it('has a page title', () => {
    expect(route?.title).toBe('Account · CASE/404');
  });

  it('comes before the "not found" catch-all', () => {
    const paths = routes.map((r) => r.path);
    expect(paths.indexOf('profile')).toBeLessThan(paths.indexOf('**'));
  });
});

describe('ProfileComponent', () => {
  let http: HttpTestingController;

  async function open() {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'profile', component: ProfileComponent }]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/profile');
    const el = harness.routeNativeElement as HTMLElement;
    return { harness, el, text: () => el.textContent ?? '' };
  }

  const answerProfile = (harness: RouterTestingHarness, body: Profile = profile) => {
    http.expectOne(PROFILE_URL).flush(body);
    harness.detectChanges();
  };
  const answerMine = (harness: RouterTestingHarness, body: CaseFile[] = [made]) => {
    http.expectOne(MINE_URL).flush(body);
    harness.detectChanges();
  };
  const fail = (harness: RouterTestingHarness, url: string, code = 500) => {
    http.expectOne(url).flush({ detail: 'Boom' }, { status: code, statusText: 'Error' });
    harness.detectChanges();
  };

  afterEach(() => http.verify());

  // ---------- loading ----------

  it('asks for the profile and for the cases written, once each, with no user id', async () => {
    await open();

    const profileReq = http.expectOne(PROFILE_URL);   // expectOne takes the request out of the open list
    const mineReq = http.expectOne(MINE_URL);
    expect(profileReq.request.method).toBe('GET');
    expect(profileReq.request.urlWithParams).toBe(PROFILE_URL);   // no user id: the server reads the token
    expect(mineReq.request.method).toBe('GET');
    profileReq.flush(profile);
    mineReq.flush([made]);
  });

  it('shows loading messages until the answers arrive', async () => {
    const { harness, el } = await open();
    harness.detectChanges();

    expect(el.querySelector('[role="status"]')?.textContent).toContain('Opening your file');
    expect(el.querySelector('app-created-list [role="status"]')?.textContent).toContain('Opening your case files');

    answerProfile(harness);
    answerMine(harness);
  });

  // ---------- content ----------

  it('shows the username, the three totals, the heatmap and both lists', async () => {
    const { harness, el, text } = await open();
    answerProfile(harness);
    answerMine(harness);

    expect(el.querySelector('h1')?.textContent).toContain('inspector_nova');
    expect(el.querySelector('h1')?.classList.contains('user-title')).toBe(true);   // a long name wraps, never widens the page
    // Each figure is a label (dt) and a number (dd); the number is grouped like 4,820
    const stats = Array.from(el.querySelectorAll('.stats > div')).map(
      (d) => `${d.querySelector('dt')?.textContent?.trim()}: ${d.querySelector('dd')?.textContent?.trim()}`,
    );
    expect(stats).toEqual(['Points: 4,820', 'Cases solved: 2', 'Cases written: 1']);
    expect(el.querySelector('app-activity-heatmap h2')?.textContent).toContain('2 cases solved in the last year');
    expect(el.querySelectorAll('app-solved-list li.row').length).toBe(2);
    expect(el.querySelectorAll('app-created-list li.row').length).toBe(1);
    expect(text()).toContain('Salt on the Windowsill');
  });

  it('shows the username with the initial when there is no display name and no avatar', async () => {
    const { harness, el } = await open();
    answerProfile(harness);
    answerMine(harness);

    expect(el.querySelector('h1')?.textContent?.trim()).toBe('inspector_nova');
    expect(el.querySelector('.handle')).toBeNull();
    expect(el.querySelector('.badge')?.textContent?.trim()).toBe('I');
    expect(el.querySelector('.badge svg')).toBeNull();
  });

  it('shows the display name as the heading, the username under it, and the chosen glyph', async () => {
    const { harness, el } = await open();
    answerProfile(harness, { ...profile, displayName: 'Nova Reyes', avatar: 'fedora' });
    answerMine(harness);

    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Nova Reyes');
    expect(el.querySelector('.handle')?.textContent?.trim()).toBe('@inspector_nova');
    expect(el.querySelector('.badge svg')).not.toBeNull();
    expect(el.querySelector('.badge')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('takes the badge initial from the display name when no glyph is chosen', async () => {
    const { harness, el } = await open();
    answerProfile(harness, { ...profile, displayName: 'Zed', avatar: null });
    answerMine(harness);

    expect(el.querySelector('.badge')?.textContent?.trim()).toBe('Z');
  });

  it('puts "Cases created" before "Cases solved" in the page, so they sit left and right on a wide screen', async () => {
    const { harness, el } = await open();
    answerProfile(harness);
    answerMine(harness);

    const headings = Array.from(el.querySelectorAll('.columns h2')).map((h) => h.textContent?.trim());
    expect(headings).toEqual(['Cases created', 'Cases solved']);
  });

  it('is ready for a user with nothing yet: zero totals and the empty messages', async () => {
    const { harness, el, text } = await open();
    answerProfile(harness, { username: 'nora', totalPoints: 0, solvedCount: 0, createdCount: 0, solved: [], activity: [] });
    answerMine(harness, []);

    expect(el.querySelector('app-activity-heatmap h2')?.textContent).toContain('0 cases solved in the last year');
    expect(text()).toContain('No case solved yet');
    expect(text()).toContain('You have not written a case yet');
  });

  it('never shows an email or any solution data', async () => {
    const { harness, text } = await open();
    answerProfile(harness);
    answerMine(harness);

    expect(text().toLowerCase()).not.toContain('explanation');
    expect(text()).not.toContain('@');
  });

  // ---------- independent failures ----------

  it('a failing profile keeps the created list, with its own Try again that asks for the profile only', async () => {
    const { harness, el } = await open();
    fail(harness, PROFILE_URL);
    answerMine(harness);

    expect(el.querySelector('.load-error .notice.error')?.textContent).toContain('Boom');
    expect(el.querySelectorAll('app-created-list li.row').length).toBe(1);
    expect(el.querySelector('app-solved-list')).toBeNull();
    expect(el.querySelector('.solved')?.textContent).toContain('appear here once your file has loaded');

    (el.querySelector('.load-error button') as HTMLButtonElement).click();
    http.expectNone(MINE_URL);   // the created list is not asked again
    answerProfile(harness);

    expect(el.querySelector('.load-error')).toBeNull();
    expect(el.querySelector('h1')?.textContent).toContain('inspector_nova');
  });

  it('a failing created list keeps the profile, with its own Try again that asks for the cases only', async () => {
    const { harness, el } = await open();
    answerProfile(harness);
    fail(harness, MINE_URL);

    expect(el.querySelector('app-created-list .notice.error')?.textContent).toContain('Boom');
    expect(el.querySelector('.stats')).not.toBeNull();
    expect(el.querySelectorAll('app-solved-list li.row').length).toBe(2);

    (el.querySelector('app-created-list button') as HTMLButtonElement).click();
    http.expectNone(PROFILE_URL);   // the profile is not asked again
    answerMine(harness);

    expect(el.querySelector('app-created-list .notice.error')).toBeNull();
    expect(el.querySelectorAll('app-created-list li.row').length).toBe(1);
  });

  it('an unreachable API shows the readable message', async () => {
    const { harness, el } = await open();
    http.expectOne(PROFILE_URL).error(new ProgressEvent('error'));
    http.expectOne(MINE_URL).error(new ProgressEvent('error'));
    harness.detectChanges();

    expect(el.querySelectorAll('.notice.error').length).toBe(2);
    expect(el.textContent).toContain('Cannot reach the archive server');
  });
});
