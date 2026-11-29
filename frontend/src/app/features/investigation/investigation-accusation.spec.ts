import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { User } from '../../core/models/auth.model';
import { CaseFile } from '../../core/models/case-file.model';
import { Evidence } from '../../core/models/evidence.model';
import { MyStatus } from '../../core/models/investigation.model';
import { Suspect } from '../../core/models/suspect.model';
import { AuthService } from '../../core/services/auth.service';
import { InvestigationComponent } from './investigation.component';

// The sections of the room and the accusation: wrong, correct, locked, solved, author, 400 / 401 / 409.
// (The load states of the page itself are in investigation.component.spec.ts.)

const SECRET_EXPLANATION = 'Key tag #2 was used at 22:40 by the culprit.';

const caseFile: CaseFile = {
  id: 1, code: '001', title: 'The Last Photograph', category: 'Homicide', difficulty: 'MEDIUM', status: 'OPEN',
  location: 'Studio Moreau, Paris', incidentDate: '2026-10-30', victimName: 'Arthur Moreau', description: null,
  suspectCount: 2, evidenceCount: 2, authorUsername: null,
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

const fresh: MyStatus = { attemptsUsed: 1, attemptsLeft: 2, solved: false, locked: false };
const user: User = { id: 5, username: 'nora', email: 'nora@example.com', role: 'USER', createdAt: '2026-01-01T00:00:00Z' };

const STATUS_URL = '/api/cases/1/my-status';
const ACCUSE_URL = '/api/cases/1/accuse';

describe('InvestigationComponent (sections and accusation)', () => {
  let http: HttpTestingController;

  async function open(options: { author?: boolean; status?: MyStatus } = {}) {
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
    harness.detectChanges();
    const el = harness.routeNativeElement as HTMLElement;
    return { harness, el, text: () => el.textContent ?? '' };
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
    const { harness, el } = await open({ status: { attemptsUsed: 2, attemptsLeft: 1, solved: false, locked: false } });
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

  // ---------- locked / solved / author ----------

  it('locked: clear message, the form is disabled, and no explanation is shown', async () => {
    const { el, text } = await open({ status: { attemptsUsed: 3, attemptsLeft: 0, solved: false, locked: true } });

    expect(el.querySelector('.desk')?.textContent).toContain('No attempts left');
    expect(submitButton(el).disabled).toBe(true);
    expect(Array.from(el.querySelectorAll<HTMLInputElement>('.desk input')).every((i) => i.disabled)).toBe(true);
    expect(el.querySelector('app-verdict-panel')).toBeNull();
    expect(text()).not.toContain(SECRET_EXPLANATION);
  });

  it('already solved (after a refresh): the solved state and the link back, no form, no explanation', async () => {
    const { el } = await open({ status: { attemptsUsed: 2, attemptsLeft: 1, solved: true, locked: false } });

    expect(el.querySelector('app-verdict-panel')?.textContent).toContain('You have already solved this case.');
    expect(el.querySelector('app-verdict-panel a')?.getAttribute('href')).toBe('/cases/1');
    expect(el.querySelector('app-accusation-form')).toBeNull();
    expect(el.querySelector('.explanation')).toBeNull();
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
    http.expectOne(STATUS_URL).flush({ attemptsUsed: 1, attemptsLeft: 2, solved: true, locked: false });
    harness.detectChanges();

    expect(el.querySelector('app-verdict-panel')).not.toBeNull();
    expect(el.querySelector('app-accusation-form')).toBeNull();
  });
});
