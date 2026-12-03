import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { authGuard } from '../../core/guards/auth.guard';
import { User } from '../../core/models/auth.model';
import { CaseFile } from '../../core/models/case-file.model';
import { Evidence } from '../../core/models/evidence.model';
import { MyFlags, MyStatus } from '../../core/models/investigation.model';
import { Suspect } from '../../core/models/suspect.model';
import { AuthService } from '../../core/services/auth.service';
import { InvestigationComponent } from './investigation.component';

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
  description: null,
  suspectCount: 1,
  evidenceCount: 1,
  authorUsername: null, playable: true,
};

const suspects: Suspect[] = [
  {
    id: 11, caseId: 1, name: 'Claire Dubois', role: 'Assistant', age: 29, connection: null,
    description: null, statement: null, statements: [{ id: 1, position: 1, text: 'I was home.' }],
  },
];

const evidence: Evidence[] = [
  {
    id: 21, caseId: 1, code: 'E01', name: 'Darkroom access log', description: null,
    forensicFindings: null, type: 'DOCUMENT', content: { text: 'Log' },
  },
];

const status: MyStatus = { attemptsUsed: 1, attemptsLeft: 2, solved: false, locked: false, pointsEarned: null };

const CASE_URL = '/api/cases/1';
const SUSPECTS_URL = '/api/suspects?caseId=1';
const EVIDENCE_URL = '/api/evidence?caseId=1';
const STATUS_URL = '/api/cases/1/my-status';
const FLAGS_URL = '/api/cases/1/my-flags';
const noFlags: MyFlags = { found: [], wrongFlagsLeft: 5 };

const user: User = { id: 5, username: 'nora', email: 'nora@example.com', role: 'USER', createdAt: '2026-01-01T00:00:00Z' };

describe('investigation route', () => {
  it('is behind authGuard, so a logged-out visitor goes to /login?returnUrl=...', () => {
    const route = routes.find((r) => r.path === 'cases/:id/investigate');
    expect(route?.canActivate).toContain(authGuard);
  });
});

describe('InvestigationComponent (page and load states)', () => {
  let http: HttpTestingController;

  async function open(url = '/cases/1/investigate') {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'cases/:id/investigate', component: InvestigationComponent }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { currentUser: signal<User | null>(user), isLoggedIn: signal(true) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    const el = harness.routeNativeElement as HTMLElement;
    return { harness, el, text: () => el.textContent ?? '' };
  }

  const answerAll = (harness: RouterTestingHarness) => {
    http.expectOne(CASE_URL).flush(caseFile);
    http.expectOne(SUSPECTS_URL).flush(suspects);
    http.expectOne(EVIDENCE_URL).flush(evidence);
    http.expectOne(STATUS_URL).flush(status);
    http.expectOne(FLAGS_URL).flush(noFlags);
    harness.detectChanges();
  };

  const fail = (url: string, code = 500) =>
    http.expectOne(url).flush({ detail: 'Boom' }, { status: code, statusText: 'Error' });

  afterEach(() => http.verify());

  it('shows a loading message until the case arrives', async () => {
    const { harness, el } = await open();
    harness.detectChanges();

    expect(el.querySelector('[role="status"]')?.textContent).toContain('Opening the investigation room');

    answerAll(harness);
  });

  it('shows the title, "Investigation in progress" and the attempts left', async () => {
    const { harness, el, text } = await open();
    answerAll(harness);

    expect(el.querySelector('h1')?.textContent).toContain('The Last Photograph');
    expect(el.querySelector('h1')?.classList.contains('user-title')).toBe(true);   // a long title wraps, never widens the page
    expect(text()).toContain('Investigation in progress');
    expect(el.querySelector('.attempts')?.textContent).toContain('2 of 3');
    expect(el.querySelector('.crumbs [aria-current="page"]')?.textContent).toContain('Investigation');
  });

  it('shows an error with a Try again button that loads everything again', async () => {
    const { harness, el, text } = await open();
    fail(CASE_URL);
    http.expectOne(SUSPECTS_URL).flush(suspects);
    http.expectOne(EVIDENCE_URL).flush(evidence);
    http.expectOne(STATUS_URL).flush(status);
    http.expectOne(FLAGS_URL).flush(noFlags);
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
    http.expectOne(STATUS_URL).flush(status);
    http.expectOne(FLAGS_URL).flush(noFlags);
    harness.detectChanges();

    expect(text()).toContain('No case file with this number.');
    expect(el.querySelector('.load-error button')).toBeNull();
    expect(el.querySelector('.load-error a')?.textContent).toContain('Back to the archive');
  });

  it('a non-numeric id is "not found" and sends no request', async () => {
    const { harness, text } = await open('/cases/abc/investigate');
    harness.detectChanges();

    expect(text()).toContain('No case file with this number.');
    http.expectNone(() => true);
  });

  it('a failing suspects list only breaks its own section, with its own retry', async () => {
    const { harness, el, text } = await open();
    http.expectOne(CASE_URL).flush(caseFile);
    fail(SUSPECTS_URL);
    http.expectOne(EVIDENCE_URL).flush(evidence);
    http.expectOne(STATUS_URL).flush(status);
    http.expectOne(FLAGS_URL).flush(noFlags);
    harness.detectChanges();

    expect(text()).toContain('The Last Photograph');
    expect(el.querySelector('.statements .notice.error')).not.toBeNull();
    expect(el.querySelector('.evidence .notice.error')).toBeNull();

    (el.querySelector('.statements .load-error button') as HTMLButtonElement).click();
    http.expectOne(SUSPECTS_URL).flush(suspects);
    harness.detectChanges();
    expect(el.querySelector('.statements .notice.error')).toBeNull();
  });

  it('a failing evidence list only breaks its own section, with its own retry', async () => {
    const { harness, el } = await open();
    http.expectOne(CASE_URL).flush(caseFile);
    http.expectOne(SUSPECTS_URL).flush(suspects);
    fail(EVIDENCE_URL);
    http.expectOne(STATUS_URL).flush(status);
    http.expectOne(FLAGS_URL).flush(noFlags);
    harness.detectChanges();

    expect(el.querySelector('.evidence .notice.error')).not.toBeNull();
    expect(el.querySelector('.statements .notice.error')).toBeNull();

    (el.querySelector('.evidence button') as HTMLButtonElement).click();
    http.expectOne(EVIDENCE_URL).flush(evidence);
    harness.detectChanges();
    expect(el.querySelector('.evidence .notice.error')).toBeNull();
  });

  it('a failing my-status keeps the page and offers its own retry in the header', async () => {
    const { harness, el, text } = await open();
    http.expectOne(CASE_URL).flush(caseFile);
    http.expectOne(SUSPECTS_URL).flush(suspects);
    http.expectOne(EVIDENCE_URL).flush(evidence);
    fail(STATUS_URL);
    http.expectOne(FLAGS_URL).flush(noFlags);
    harness.detectChanges();

    expect(text()).toContain('The Last Photograph');
    expect(el.querySelector('.attempts .notice.error')).not.toBeNull();

    (el.querySelector('.attempts button') as HTMLButtonElement).click();
    http.expectOne(STATUS_URL).flush({ ...status });   // the retry asks my-status only
    harness.detectChanges();
    expect(el.querySelector('.attempts')?.textContent).toContain('2 of 3');
  });
});
