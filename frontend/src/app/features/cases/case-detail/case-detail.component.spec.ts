import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { User } from '../../../core/models/auth.model';
import { CaseFile } from '../../../core/models/case-file.model';
import { Evidence } from '../../../core/models/evidence.model';
import { MyStatus } from '../../../core/models/investigation.model';
import { Suspect } from '../../../core/models/suspect.model';
import { AuthService } from '../../../core/services/auth.service';
import { CaseDetailComponent } from './case-detail.component';

const SECRET_TESTIMONY = 'I never left the studio that night';
const SECRET_CONTENT = 'Row 14: badge swipe 23:41';

const caseFile: CaseFile = {
  id: 1,
  code: '001',
  title: 'The Last Photograph',
  category: 'Homicide',
  difficulty: 'MEDIUM',
  status: 'OPEN',
  location: 'Studio Moreau, Paris',
  incidentDate: '2026-10-30',
  victimName: 'Arthur Moreau',
  description: 'A photographer is found dead in his darkroom.',
  suspectCount: 2,
  evidenceCount: 2,
  authorUsername: null, playable: true,
};

const suspects: Suspect[] = [
  {
    id: 11, caseId: 1, name: 'Claire Dubois', role: 'Assistant', age: 29,
    connection: 'Worked with the victim for six years', description: null, statement: SECRET_TESTIMONY,
    statements: [{ id: 1, position: 1, text: SECRET_TESTIMONY }],
  },
  {
    id: 12, caseId: 1, name: 'Marc Lefort', role: 'Gallery owner', age: 51,
    connection: null, description: null, statement: null, statements: [],
  },
];

const evidence: Evidence[] = [
  {
    id: 21, caseId: 1, code: 'E01', name: 'Darkroom access log', description: 'A printed log',
    forensicFindings: 'Fingerprints on the log', type: 'TABLE', content: { rows: [[SECRET_CONTENT]] },
  },
  {
    id: 22, caseId: 1, code: 'E02', name: 'Torn contact sheet', description: null,
    forensicFindings: null, type: 'PHOTO', content: { caption: SECRET_CONTENT },
  },
];

const user = (username: string, role: 'USER' | 'ADMIN' = 'USER'): User => ({
  id: 5, username, email: `${username}@example.com`, role, createdAt: '2026-01-01T00:00:00Z',
});

const status: MyStatus = { attemptsUsed: 1, attemptsLeft: 2, solved: false, locked: false, pointsEarned: null };

const CASE_URL = '/api/cases/1';
const SUSPECTS_URL = '/api/suspects?caseId=1';
const EVIDENCE_URL = '/api/evidence?caseId=1';
const STATUS_URL = '/api/cases/1/my-status';

describe('CaseDetailComponent', () => {
  let http: HttpTestingController;

  async function open(options: { user?: User | null; url?: string } = {}) {
    const currentUser = signal<User | null>(options.user ?? null);
    const isLoggedIn = signal(options.user != null);
    // Same rule as AuthService.canModify (tested in auth.service.spec.ts): the author or an ADMIN
    const canModify = (c: { authorUsername: string | null }) => {
      const u = currentUser();
      return u !== null && (u.role === 'ADMIN' || (c.authorUsername !== null && c.authorUsername === u.username));
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'cases/:id', component: CaseDetailComponent }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { currentUser, isLoggedIn, canModify } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(options.url ?? '/cases/1');
    const el = harness.routeNativeElement as HTMLElement;
    const text = () => el.textContent ?? '';
    return { harness, el, text };
  }

  const answerAll = (
    harness: RouterTestingHarness,
    answers: { case?: CaseFile; suspects?: Suspect[]; evidence?: Evidence[]; status?: MyStatus | null } = {},
  ) => {
    http.expectOne(CASE_URL).flush(answers.case ?? caseFile);
    http.expectOne(SUSPECTS_URL).flush(answers.suspects ?? suspects);
    http.expectOne(EVIDENCE_URL).flush(answers.evidence ?? evidence);
    if (answers.status !== null && answers.status !== undefined) {
      http.expectOne(STATUS_URL).flush(answers.status);
    }
    harness.detectChanges();
  };

  const fail = (url: string, statusCode = 500) =>
    http.expectOne(url).flush({ detail: 'Boom' }, { status: statusCode, statusText: 'Error' });

  // Fails the test if the page made any request nobody expected.
  afterEach(() => http.verify());

  // ---------- states ----------

  it('shows a loading message until the case arrives', async () => {
    const { harness, el } = await open();
    harness.detectChanges();

    expect(el.querySelector('[role="status"]')?.textContent).toContain('Opening the file');

    answerAll(harness);
  });

  it('shows an error with a Try again button that loads everything again', async () => {
    const { harness, el, text } = await open();
    fail(CASE_URL);
    http.expectOne(SUSPECTS_URL).flush(suspects);
    http.expectOne(EVIDENCE_URL).flush(evidence);
    harness.detectChanges();

    expect(el.querySelector('.notice.error')?.textContent).toContain('Boom');
    (el.querySelector('.load-error button') as HTMLButtonElement).click();
    answerAll(harness);

    expect(text()).toContain('The Last Photograph');
  });

  it('says "not found" without a retry button when the case does not exist', async () => {
    const { harness, el, text } = await open();
    fail(CASE_URL, 404);
    http.expectOne(SUSPECTS_URL).flush([]);
    http.expectOne(EVIDENCE_URL).flush([]);
    harness.detectChanges();

    expect(text()).toContain('No case file with this number.');
    expect(el.querySelector('.load-error button')).toBeNull();
    expect(el.querySelector('.load-error a')?.textContent).toContain('Back to the archive');
  });

  it('a non-numeric id is "not found" and sends no request', async () => {
    const { harness, text } = await open({ url: '/cases/abc' });
    harness.detectChanges();

    expect(text()).toContain('No case file with this number.');
    http.expectNone(() => true);
  });

  it('shows the empty messages when there are no suspects and no evidence', async () => {
    const { harness, text } = await open();
    answerAll(harness, { case: { ...caseFile, playable: false }, suspects: [], evidence: [] });

    expect(text()).toContain('No suspect on file yet.');
    expect(text()).toContain('No evidence logged yet.');
  });

  it('a failing suspects list only breaks its own section, with its own retry', async () => {
    const { harness, el, text } = await open();
    http.expectOne(CASE_URL).flush(caseFile);
    fail(SUSPECTS_URL);
    http.expectOne(EVIDENCE_URL).flush(evidence);
    harness.detectChanges();

    expect(text()).toContain('The Last Photograph');
    expect(text()).toContain('Darkroom access log');
    expect(el.querySelector('.suspects .notice.error')).not.toBeNull();

    (el.querySelector('.suspects button') as HTMLButtonElement).click();
    http.expectOne(SUSPECTS_URL).flush(suspects);
    harness.detectChanges();
    expect(text()).toContain('Claire Dubois');
  });

  // ---------- content ----------

  it('shows the title, the tags, the story and the breadcrumb', async () => {
    const { harness, el, text } = await open();
    answerAll(harness);

    expect(el.querySelector('h1')?.textContent).toContain('The Last Photograph');
    expect(el.querySelector('h1')?.classList.contains('user-title')).toBe(true);   // a long title wraps, never widens the page
    expect(el.querySelector('app-difficulty-tag')?.textContent).toContain('Medium');
    expect(el.querySelector('app-status-badge')?.textContent).toContain('Open');
    expect(text()).toContain('A photographer is found dead in his darkroom.');
    expect(el.querySelector('.crumbs')?.textContent).toContain('Discover');
    expect(el.querySelector('.crumbs [aria-current="page"]')?.textContent).toContain('CASE/001');
  });

  it('shows the meta block, with "CASE/404 team" when the case has no author', async () => {
    const { harness, text } = await open();
    answerAll(harness);

    for (const value of ['Homicide', 'Studio Moreau, Paris', '30 October 2026', 'Arthur Moreau', 'CASE/404 team']) {
      expect(text()).toContain(value);
    }
  });

  it('shows the author name when there is one', async () => {
    const { harness, text } = await open();
    answerAll(harness, { case: { ...caseFile, authorUsername: 'holmes' } });

    expect(text()).toContain('holmes');
    expect(text()).not.toContain('CASE/404 team');
  });

  it('lists suspects with name, role and connection, and no testimony', async () => {
    const { harness, text } = await open();
    answerAll(harness);

    expect(text()).toContain('Claire Dubois');
    expect(text()).toContain('Assistant');
    expect(text()).toContain('Worked with the victim for six years');
    expect(text()).toContain('Marc Lefort');
    expect(text()).not.toContain(SECRET_TESTIMONY);
  });

  it('lists evidence with code and name only, never the content', async () => {
    const { harness, el, text } = await open();
    answerAll(harness);

    expect(el.querySelector('.evidence .tag')?.textContent).toContain('E01');
    expect(text()).toContain('Darkroom access log');
    expect(text()).toContain('Torn contact sheet');
    expect(text()).not.toContain(SECRET_CONTENT);
    expect(text()).not.toContain('Fingerprints on the log');
  });

  it('Start investigation links to /cases/:id/investigate', async () => {
    const { harness, el } = await open();
    answerAll(harness);

    const start = el.querySelector('a.btn.primary') as HTMLAnchorElement;
    expect(start.textContent).toContain('Start investigation');
    expect(start.getAttribute('href')).toBe('/cases/1/investigate');
  });

  // ---------- draft (a case that is not playable yet) ----------

  const draft: CaseFile = { ...caseFile, playable: false, authorUsername: 'holmes' };

  it('a playable case has no Draft tag and an enabled Start link', async () => {
    const { harness, el } = await open();
    answerAll(harness);

    expect(el.querySelector('app-draft-tag')).toBeNull();
    expect(el.querySelector('button.primary')).toBeNull();
    expect(el.querySelector('a[href$="/investigate"]')).not.toBeNull();
    expect(el.querySelector('.hint#draft-hint')).toBeNull();
  });

  it('a draft shows the Draft tag in the header tags', async () => {
    const { harness, el } = await open({ user: user('watson') });
    answerAll(harness, { case: draft, status });

    expect(el.querySelector('.head .tags app-draft-tag')?.textContent).toContain('Draft');
  });

  it('a draft disables Start, with no link to /investigate', async () => {
    const { harness, el } = await open({ user: user('watson') });
    answerAll(harness, { case: draft, status });

    const button = el.querySelector('button.primary') as HTMLButtonElement;
    expect(button.textContent).toContain('Start investigation');
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-describedby')).toBe('draft-hint');
    expect(el.querySelector('a[href$="/investigate"]')).toBeNull();
  });

  it('a draft tells the author to finish the solution in Manage this case', async () => {
    const { harness, el } = await open({ user: user('holmes') });
    answerAll(harness, { case: draft, status });

    expect(el.querySelector('#draft-hint')?.textContent?.trim()).toBe('Draft: finish the solution in Manage this case');
  });

  it('a draft tells an ADMIN the same as the author (canManage)', async () => {
    const { harness, el } = await open({ user: user('root', 'ADMIN') });
    answerAll(harness, { case: draft, status });

    expect(el.querySelector('#draft-hint')?.textContent?.trim()).toBe('Draft: finish the solution in Manage this case');
  });

  it('a draft tells other users that the author has not finished it', async () => {
    const { harness, el } = await open({ user: user('watson') });
    answerAll(harness, { case: draft, status });

    expect(el.querySelector('#draft-hint')?.textContent?.trim()).toBe('Draft: the author has not finished this case yet');
  });

  it('states that the culprit is never sent to the browser', async () => {
    const { harness, text } = await open();
    answerAll(harness);

    expect(text()).toContain('The culprit is never sent to your browser. The server checks your accusation.');
  });

  // ---------- login state ----------

  it('logged out: asks for no status and shows the sign-in link with a returnUrl', async () => {
    const { harness, el } = await open({ user: null });
    answerAll(harness, { status: null });   // answerAll does not expect a status request

    const link = el.querySelector('.signin a') as HTMLAnchorElement;
    expect(link.textContent).toContain('Sign in to investigate');
    expect(link.getAttribute('href')).toBe('/login?returnUrl=%2Fcases%2F1');
  });

  it('logged in: asks for the status and shows the attempts left', async () => {
    const { harness, text } = await open({ user: user('watson') });
    answerAll(harness, { status });

    expect(text()).toContain('2 of 3');
    expect(text()).toContain('Not solved yet');
  });

  it('a failing status request does not hide the case file', async () => {
    const { harness, text } = await open({ user: user('watson') });
    http.expectOne(CASE_URL).flush(caseFile);
    http.expectOne(SUSPECTS_URL).flush(suspects);
    http.expectOne(EVIDENCE_URL).flush(evidence);
    fail(STATUS_URL);
    harness.detectChanges();

    expect(text()).toContain('The Last Photograph');
    expect(text()).toContain('Your progress could not be loaded.');
  });

  // ---------- "Manage this case" ----------

  it('shows "Manage this case" to the author', async () => {
    const { harness, el } = await open({ user: user('holmes') });
    answerAll(harness, { case: { ...caseFile, authorUsername: 'holmes' }, status });

    const manage = el.querySelector('a[href="/cases/1/manage"]');
    expect(manage?.textContent).toContain('Manage this case');
  });

  it('shows "Manage this case" to an ADMIN who is not the author', async () => {
    const { harness, el } = await open({ user: user('chief', 'ADMIN') });
    answerAll(harness, { case: { ...caseFile, authorUsername: 'holmes' }, status });

    expect(el.querySelector('a[href="/cases/1/manage"]')).not.toBeNull();
  });

  it('hides "Manage this case" from another user and from a visitor', async () => {
    const other = await open({ user: user('watson') });
    answerAll(other.harness, { case: { ...caseFile, authorUsername: 'holmes' }, status });
    expect(other.el.querySelector('a[href="/cases/1/manage"]')).toBeNull();
  });

  it('hides "Manage this case" from a visitor who is not logged in', async () => {
    const { harness, el } = await open({ user: null });
    answerAll(harness, { case: { ...caseFile, authorUsername: 'holmes' }, status: null });

    expect(el.querySelector('a[href="/cases/1/manage"]')).toBeNull();
  });

  // ---------- nothing secret ----------

  it('only ever asks for the four public and player endpoints', async () => {
    const { harness } = await open({ user: user('watson') });
    answerAll(harness, { status });

    // answerAll matched exactly the four URLs; verify() fails if any other request is pending.
    http.verify();
  });
});
