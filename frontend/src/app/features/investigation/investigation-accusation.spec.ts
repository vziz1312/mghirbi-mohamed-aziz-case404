import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { User } from '../../core/models/auth.model';
import { CaseFile } from '../../core/models/case-file.model';
import { Evidence } from '../../core/models/evidence.model';
import { MySolution, MyStatus } from '../../core/models/investigation.model';
import { Suspect } from '../../core/models/suspect.model';
import { AuthService } from '../../core/services/auth.service';
import { InvestigationComponent } from './investigation.component';

// The sections of the room and the accusation: wrong, correct, locked, solved, author, 400 / 401 / 409.
// (The load states of the page itself are in investigation.component.spec.ts.)

const SECRET_EXPLANATION = 'Key tag #2 was used at 22:40 by the culprit.';

const caseFile: CaseFile = {
  id: 1, code: '001', title: 'The Last Photograph', category: 'Homicide', difficulty: 'MEDIUM', status: 'OPEN',
  location: 'Studio Moreau, Paris', incidentDate: '2026-10-30', victimName: 'Arthur Moreau', description: null,
  suspectCount: 2, evidenceCount: 2, authorUsername: null, playable: true,
};

const suspects: Suspect[] = [
  { id: 11, caseId: 1, name: 'Claire Dubois', role: 'Assistant', age: 29, connection: null, description: null, statement: null,
    statements: [{ id: 1, position: 1, text: 'I was home.' }] },
  { id: 12, caseId: 1, name: 'Marc Lefort', role: 'Gallery owner', age: 51, connection: null, description: null, statement: null,
    statements: [] },
];

const exhibits: Evidence[] = [
  { id: 21, caseId: 1, code: 'E01', name: 'Darkroom access log', description: null, forensicFindings: null, type: 'TABLE',
    content: { columns: ['time', 'event'], rows: [['22:05', 'exit']], note: 'Tag #2 belongs to one person.' } },
  { id: 22, caseId: 1, code: 'E02', name: 'Torn contact sheet', description: null, forensicFindings: null, type: 'PHOTO',
    content: { caption: 'A pale coat in the reflection.' } },
];

const fresh: MyStatus = { attemptsUsed: 1, attemptsLeft: 2, solved: false, locked: false, pointsEarned: null };
const user: User = { id: 5, username: 'nora', email: 'nora@example.com', role: 'USER', createdAt: '2026-01-01T00:00:00Z' };

const solvedStatus: MyStatus = { attemptsUsed: 2, attemptsLeft: 1, solved: true, locked: false, pointsEarned: 15 };
const verdict: MySolution = { pointsEarned: 15, attemptsUsed: 2, explanation: SECRET_EXPLANATION, keyEvidenceIds: [21] };

const STATUS_URL = '/api/cases/1/my-status';
const FLAGS_URL = '/api/cases/1/my-flags';
const SOLUTION_URL = '/api/cases/1/my-solution';
const ACCUSE_URL = '/api/cases/1/accuse';

describe('InvestigationComponent (sections and accusation)', () => {
  let http: HttpTestingController;

  /**
   * A solved status makes the page request my-solution. `solution` says how the server answers:
   * the verdict (default), an error, or 'hold' (no answer yet: the test flushes `solutionReq` itself).
   */
  async function open(options: { author?: boolean; status?: MyStatus; solution?: MySolution | 'error' | 'hold' } = {}) {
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
    await harness.navigateByUrl('/cases/1/investigate');
    http.expectOne('/api/cases/1').flush({ ...caseFile, authorUsername: options.author ? 'nora' : null });
    http.expectOne('/api/suspects?caseId=1').flush(suspects);
    http.expectOne('/api/evidence?caseId=1').flush(exhibits);
    http.expectOne(STATUS_URL).flush(options.status ?? fresh);
    http.expectOne(FLAGS_URL).flush({ found: [], wrongFlagsLeft: 5 });
    const solutionReq = (options.status ?? fresh).solved ? http.expectOne(SOLUTION_URL) : null;
    if (solutionReq && options.solution === 'error') {
      solutionReq.flush({ detail: 'Boom' }, { status: 500, statusText: 'Error' });
    } else if (solutionReq && options.solution !== 'hold') {
      solutionReq.flush(options.solution ?? verdict);
    }
    harness.detectChanges();
    const el = harness.routeNativeElement as HTMLElement;
    return { harness, el, solutionReq, text: () => el.textContent ?? '' };
  }

  const submitButton = (el: HTMLElement) => el.querySelector('button[type="submit"]') as HTMLButtonElement;

  function tickAndSend(harness: RouterTestingHarness, el: HTMLElement) {
    (el.querySelector('input[type="radio"]') as HTMLInputElement).click();
    (el.querySelectorAll('input[type="checkbox"]')[0] as HTMLInputElement).click();
    harness.detectChanges();
    submitButton(el).click();
    harness.detectChanges();
  }

  function answer(harness: RouterTestingHarness, body: object, code = 200) {
    http.expectOne(ACCUSE_URL).flush(body, { status: code, statusText: code === 200 ? 'OK' : 'Error' });
    harness.detectChanges();
  }

  afterEach(() => http.verify());

  // ---------- sections ----------

  it('shows each suspect and every sentence of their statement in its own element with its id', async () => {
    const { el } = await open();

    expect(el.querySelector('.statements')?.textContent).toContain('Claire Dubois');
    expect(el.querySelector('[data-statement-id="1"]')?.textContent).toContain('I was home.');
  });

  it('opens and closes an exhibit, and its content comes from the API', async () => {
    const { harness, el } = await open();
    const toggle = el.querySelector('.entry button') as HTMLButtonElement;

    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(el.querySelector('app-evidence-viewer')).toBeNull();

    toggle.click();
    harness.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelector('.evidence table th')?.textContent).toBe('time');
    expect(el.querySelector('.evidence .note')?.textContent).toContain('Tag #2 belongs to one person.');

    toggle.click();
    harness.detectChanges();
    expect(el.querySelector('app-evidence-viewer')).toBeNull();
  });

  it('shows the private notes box, labelled "Only you can see this"', async () => {
    const { el, text } = await open();

    expect(el.querySelector('.notes textarea')).not.toBeNull();
    expect(text()).toContain('Only you can see this');
  });

  // ---------- wrong ----------

  it('a wrong answer shows only "Incorrect. N attempt(s) left.", keeps the selection and updates the header', async () => {
    const { harness, el, text } = await open();
    tickAndSend(harness, el);
    answer(harness, { correct: false, attemptsLeft: 1 });

    expect(el.querySelector('.outcome')?.textContent).toBe('Incorrect. 1 attempt left.');
    expect(el.querySelector('.attempts')?.textContent).toContain('1 of 3');
    expect((el.querySelector('input[type="radio"]') as HTMLInputElement).checked).toBe(true);
    expect((el.querySelectorAll('input[type="checkbox"]')[0] as HTMLInputElement).checked).toBe(true);
    expect(text()).not.toContain(SECRET_EXPLANATION);
    expect(el.querySelector('app-verdict-panel')).toBeNull();
  });

  it('sends the chosen suspect and evidence, and the button is off while the request runs', async () => {
    const { harness, el } = await open();
    tickAndSend(harness, el);

    const req = http.expectOne(ACCUSE_URL);
    expect(req.request.body).toEqual({ suspectId: 11, evidenceIds: [21] });
    expect(submitButton(el).disabled).toBe(true);
    req.flush({ correct: false, attemptsLeft: 1 });
  });

  it('the last wrong answer ends in the locked state', async () => {
    const { harness, el } = await open({ status: { attemptsUsed: 2, attemptsLeft: 1, solved: false, locked: false, pointsEarned: null } });
    tickAndSend(harness, el);
    answer(harness, { correct: false, attemptsLeft: 0 });

    expect(el.querySelector('.outcome')?.textContent).toBe('Incorrect. 0 attempts left.');
    expect(el.querySelector('.desk')?.textContent).toContain('No attempts left');
    expect(submitButton(el).disabled).toBe(true);
  });

  // ---------- correct ----------

  it('a correct answer shows the verdict: points, explanation, key evidence and the link back', async () => {
    const { harness, el, text } = await open();
    tickAndSend(harness, el);
    answer(harness, {
      correct: true, pointsEarned: 15, attemptsUsed: 2, attemptsLeft: 1,
      explanation: SECRET_EXPLANATION, keyEvidenceIds: [21],
    });

    expect(el.querySelector('app-verdict-panel')).not.toBeNull();
    expect(text()).toContain('15 pts');
    expect(text()).toContain(SECRET_EXPLANATION);
    expect(el.querySelector('.key')?.textContent).toContain('Darkroom access log');
    expect(el.querySelector('app-verdict-panel a')?.getAttribute('href')).toBe('/cases/1');
    expect(el.querySelector('app-accusation-form')).toBeNull();
  });

  // ---------- celebration overlay ----------

  const overlay = (el: HTMLElement) => el.querySelector('app-case-solved-overlay');

  it('celebrates right after a correct answer, then closes back to the verdict', async () => {
    const { harness, el } = await open();
    expect(overlay(el)).toBeNull();

    tickAndSend(harness, el);
    answer(harness, {
      correct: true, pointsEarned: 15, attemptsUsed: 2, attemptsLeft: 1,
      explanation: SECRET_EXPLANATION, keyEvidenceIds: [21],
    });
    await harness.fixture.whenStable();

    expect(overlay(el)?.querySelector('.code')?.textContent?.trim()).toBe('CASE/001');
    expect(overlay(el)?.querySelector('h2')?.textContent?.trim()).toBe('The Last Photograph');
    expect(Array.from(overlay(el)!.querySelectorAll('dd')).map((dd) => dd.textContent?.trim())).toEqual(['2', '2', 'Correct']);
    expect(overlay(el)?.querySelector('.result')?.textContent?.trim()).toBe('Solved in 2 of 3 attempts');
    // the verdict panel focuses its heading at the same moment: the overlay must win
    expect(document.activeElement).toBe(overlay(el)!.querySelector('a'));

    overlay(el)!.querySelector('button')!.click();
    await harness.fixture.whenStable();

    expect(overlay(el)).toBeNull();
    expect(el.querySelector('app-verdict-panel .explanation')?.textContent).toContain(SECRET_EXPLANATION);
    expect(document.activeElement).toBe(el.querySelector('app-verdict-panel h2'));
  });

  it('does not celebrate a wrong answer', async () => {
    const { harness, el } = await open();
    tickAndSend(harness, el);
    answer(harness, { correct: false, attemptsLeft: 1 });

    expect(overlay(el)).toBeNull();
  });

  it('does not celebrate when the player opens a case solved earlier', async () => {
    const { el } = await open({ status: solvedStatus });

    expect(el.querySelector('app-verdict-panel')).not.toBeNull();
    expect(overlay(el)).toBeNull();
  });

  // ---------- locked / solved / author ----------

  it('locked: clear message, the form is disabled, and no explanation is shown', async () => {
    const { el, text } = await open({ status: { attemptsUsed: 3, attemptsLeft: 0, solved: false, locked: true, pointsEarned: null } });

    expect(el.querySelector('.desk')?.textContent).toContain('No attempts left');
    expect(submitButton(el).disabled).toBe(true);
    expect(Array.from(el.querySelectorAll<HTMLInputElement>('.desk input')).every((i) => i.disabled)).toBe(true);
    expect(el.querySelector('app-verdict-panel')).toBeNull();
    expect(text()).not.toContain(SECRET_EXPLANATION);
  });

  // ---------- solved, after a refresh ----------

  it('solved after a refresh: asks my-solution once and shows points, explanation and key evidence', async () => {
    const { el, text } = await open({ status: solvedStatus });

    expect(el.querySelector('app-verdict-panel')).not.toBeNull();
    expect(el.querySelector('app-verdict-panel')?.textContent).toContain('15 pts');
    expect(text()).toContain(SECRET_EXPLANATION);
    expect(el.querySelector('.key')?.textContent).toContain('Darkroom access log');
    expect(el.querySelector('app-verdict-panel a')?.getAttribute('href')).toBe('/cases/1');
    expect(el.querySelector('app-accusation-form')).toBeNull();
    expect(el.querySelector('.explanation')).not.toBeNull();
  });

  it('solved after a refresh: shows a loading message until my-solution answers, then the verdict', async () => {
    const { harness, el, solutionReq } = await open({ status: solvedStatus, solution: 'hold' });

    expect(el.querySelector('app-verdict-panel [role="status"]')?.textContent).toContain('Loading your verdict');
    expect(el.querySelector('.explanation')).toBeNull();
    expect(el.querySelector('app-verdict-panel a')).not.toBeNull();

    solutionReq?.flush(verdict);
    harness.detectChanges();

    expect(el.querySelector('app-verdict-panel [role="status"]')).toBeNull();
    expect(el.querySelector('.explanation')?.textContent).toContain(SECRET_EXPLANATION);
  });

  it('solved after a refresh: a failing my-solution shows its own error and a retry, the rest of the page stays', async () => {
    const { harness, el, text } = await open({ status: solvedStatus, solution: 'error' });

    expect(el.querySelector('app-verdict-panel .notice.error')?.textContent).toContain('Boom');
    expect(el.querySelector('.explanation')).toBeNull();
    expect(text()).toContain('The Last Photograph');
    expect(el.querySelector('.statements')?.textContent).toContain('Claire Dubois');

    (el.querySelector('app-verdict-panel button') as HTMLButtonElement).click();
    harness.detectChanges();
    expect(el.querySelector('app-verdict-panel [role="status"]')).not.toBeNull();
    http.expectOne(SOLUTION_URL).flush(verdict);
    harness.detectChanges();

    expect(el.querySelector('app-verdict-panel .notice.error')).toBeNull();
    expect(el.querySelector('.explanation')?.textContent).toContain(SECRET_EXPLANATION);
  });

  it('not solved: my-solution is never requested (the explanation stays sealed)', async () => {
    const { el } = await open();   // afterEach http.verify() would fail on any extra request

    http.expectNone(SOLUTION_URL);
    expect(el.querySelector('app-verdict-panel')).toBeNull();
  });

  it('locked: my-solution is never requested', async () => {
    await open({ status: { attemptsUsed: 3, attemptsLeft: 0, solved: false, locked: true, pointsEarned: null } });

    http.expectNone(SOLUTION_URL);
  });

  it('a verdict already in memory (right answer just given) does not call my-solution', async () => {
    const { harness, el } = await open();
    tickAndSend(harness, el);
    answer(harness, { correct: true, pointsEarned: 15, attemptsUsed: 2, attemptsLeft: 1, explanation: SECRET_EXPLANATION, keyEvidenceIds: [21] });

    http.expectNone(SOLUTION_URL);
    expect(el.querySelector('.explanation')?.textContent).toContain(SECRET_EXPLANATION);
  });

  it('the verdict is kept in memory only: nothing is written to localStorage or sessionStorage', async () => {
    const local = vi.spyOn(Storage.prototype, 'setItem');
    await open({ status: solvedStatus });

    const wroteIt = local.mock.calls.some(([, value]) => String(value).includes(SECRET_EXPLANATION));
    local.mockRestore();

    expect(wroteIt).toBe(false);
  });

  it('the verdict is never logged', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => undefined));
    await open({ status: solvedStatus });

    const logged = spies.some((s) => s.mock.calls.some((args) => JSON.stringify(args).includes(SECRET_EXPLANATION)));
    spies.forEach((s) => s.mockRestore());

    expect(logged).toBe(false);
  });

  it('the author is told up front and gets no form', async () => {
    const { el, text } = await open({ author: true });

    expect(text()).toContain('You wrote this case, you cannot solve it.');
    expect(el.querySelector('app-accusation-form')).toBeNull();
  });

  it('a 403 on submit shows the author message', async () => {
    const { harness, el, text } = await open();
    tickAndSend(harness, el);
    answer(harness, { detail: 'You cannot solve your own case' }, 403);

    expect(text()).toContain('You wrote this case, you cannot solve it.');
    expect(el.querySelector('app-accusation-form')).toBeNull();
  });

  // ---------- errors ----------

  it('a 400 shows the API message and keeps the selection so it can be retried', async () => {
    const { harness, el } = await open();
    tickAndSend(harness, el);
    answer(harness, { detail: 'Evidence 9 is not part of this case' }, 400);

    expect(el.querySelector('.outcome')?.textContent).toContain('Evidence 9 is not part of this case');
    expect((el.querySelector('input[type="radio"]') as HTMLInputElement).checked).toBe(true);
    expect(submitButton(el).disabled).toBe(false);
  });

  it('a 401 says the session expired', async () => {
    const { harness, el } = await open();
    tickAndSend(harness, el);
    answer(harness, { detail: 'Authentication required' }, 401);

    expect(el.querySelector('.outcome')?.textContent).toContain('Your session has expired');
  });

  it('a 409 asks the server where the player stands and switches to the solved state', async () => {
    const { harness, el } = await open();
    tickAndSend(harness, el);
    answer(harness, { detail: 'You have already solved this case' }, 409);
    http.expectOne(STATUS_URL).flush({ attemptsUsed: 1, attemptsLeft: 2, solved: true, locked: false, pointsEarned: 20 });
    http.expectOne(SOLUTION_URL).flush(verdict);   // solved elsewhere: fetch the verdict
    harness.detectChanges();

    expect(el.querySelector('app-verdict-panel')).not.toBeNull();
    expect(el.querySelector('.explanation')?.textContent).toContain(SECRET_EXPLANATION);
    expect(el.querySelector('app-accusation-form')).toBeNull();
  });
});
