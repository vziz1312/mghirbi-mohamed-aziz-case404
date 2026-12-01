import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { User } from '../../core/models/auth.model';
import { CaseFile } from '../../core/models/case-file.model';
import { Evidence } from '../../core/models/evidence.model';
import { MyFlags, MyStatus } from '../../core/models/investigation.model';
import { Suspect } from '../../core/models/suspect.model';
import { AuthService } from '../../core/services/auth.service';
import { InvestigationComponent } from './investigation.component';

// The contradiction flags on the page: the section, the Flag buttons and the flag request.
// (Loading and accusation are in investigation.component.spec.ts and investigation-accusation.spec.ts.)

const caseFile: CaseFile = {
  id: 1, code: '001', title: 'The Last Photograph', category: 'Homicide', difficulty: 'MEDIUM', status: 'OPEN',
  location: 'Studio Moreau, Paris', incidentDate: '2026-10-30', victimName: 'Arthur Moreau', description: null,
  suspectCount: 1, evidenceCount: 2, authorUsername: null, playable: true,
};

const suspects: Suspect[] = [
  { id: 11, caseId: 1, name: 'Claire Dubois', role: 'Assistant', age: 29, connection: null, description: null, statement: null,
    statements: [{ id: 1, position: 1, text: 'I was home.' }] },
];

const exhibits: Evidence[] = [
  { id: 21, caseId: 1, code: 'E01', name: 'Darkroom access log', description: null, forensicFindings: null, type: 'DOCUMENT',
    content: { text: 'Log' } },
  { id: 22, caseId: 1, code: 'E02', name: 'Torn contact sheet', description: null, forensicFindings: null, type: 'PHOTO',
    content: { caption: 'A pale coat.' } },
];

const open1: MyStatus = { attemptsUsed: 0, attemptsLeft: 3, solved: false, locked: false, pointsEarned: null };
const solved: MyStatus = { attemptsUsed: 1, attemptsLeft: 2, solved: true, locked: false, pointsEarned: 20 };
const locked: MyStatus = { attemptsUsed: 3, attemptsLeft: 0, solved: false, locked: true, pointsEarned: null };
const user: User = { id: 5, username: 'nora', email: 'nora@example.com', role: 'USER', createdAt: '2026-01-01T00:00:00Z' };

const STATUS_URL = '/api/cases/1/my-status';
const FLAGS_URL = '/api/cases/1/my-flags';
const FLAG_URL = '/api/cases/1/flag';

describe('InvestigationComponent (contradiction flags)', () => {
  let http: HttpTestingController;

  /** `flags` is how my-flags answers: a list, or 'error'. A solved status also asks my-solution (answered empty here). */
  async function open(options: { author?: boolean; status?: MyStatus; flags?: MyFlags | 'error' } = {}) {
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
    const status = options.status ?? open1;
    http.expectOne(STATUS_URL).flush(status);
    const flags = options.flags ?? { found: [], wrongFlagsLeft: 5 };
    if (flags === 'error') {
      http.expectOne(FLAGS_URL).flush({ detail: 'Boom' }, { status: 500, statusText: 'Error' });
    } else {
      http.expectOne(FLAGS_URL).flush(flags);
    }
    if (status.solved) {
      http.expectOne('/api/cases/1/my-solution').flush({ pointsEarned: 20, attemptsUsed: 1, explanation: 'x', keyEvidenceIds: [21] });
    }
    harness.detectChanges();
    return { harness, el: harness.routeNativeElement as HTMLElement };
  }

  // A sentence has a Flag button and, when the case board is open, a Pin button: pick the Flag one by its word
  const flagButton = (el: HTMLElement) =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('.statement > button')).find((b) => b.textContent?.trim().startsWith('Flag')) ?? null;
  const slot = (el: HTMLElement) => el.querySelector('.flag-slot');
  const select = (el: HTMLElement) => el.querySelector('.flag-slot select') as HTMLSelectElement;
  const send = (el: HTMLElement) => el.querySelector('.flag-slot button[type="submit"]') as HTMLButtonElement;

  /** Opens the form of the first sentence and picks the exhibit at `index` (1 = E01). */
  function openAndChoose(harness: RouterTestingHarness, el: HTMLElement, index = 1) {
    flagButton(el)!.click();
    harness.detectChanges();
    select(el).selectedIndex = index;
    select(el).dispatchEvent(new Event('change'));
    harness.detectChanges();
  }

  const answerFlag = (harness: RouterTestingHarness, body: object, code = 200) => {
    http.expectOne(FLAG_URL).flush(body, { status: code, statusText: code === 200 ? 'OK' : 'Error' });
    harness.detectChanges();
  };

  afterEach(() => http.verify());

  // ---------- the section ----------

  it('shows the "Contradictions found" section with the pair the server confirmed', async () => {
    const { el } = await open({ flags: { found: [{ statementId: 1, evidenceId: 21 }], wrongFlagsLeft: 4 } });

    const section = el.querySelector('.contradictions') as HTMLElement;
    expect(section.querySelector('h2')?.textContent).toContain('Contradictions found');
    expect(section.textContent).toContain('I was home.');
    expect(section.textContent).toContain('E01');
    expect(section.textContent).toContain('4 of 5');
  });

  it('puts the brass marker on the found sentence only', async () => {
    const { el } = await open({ flags: { found: [{ statementId: 1, evidenceId: 21 }], wrongFlagsLeft: 4 } });

    expect(el.querySelector('.statements .statement.found')).not.toBeNull();
    expect(el.querySelector('.statements .found-tag')?.textContent).toContain('Contradiction found');
  });

  it('a failing my-flags only breaks its own section; the statements still work, and Try again reloads', async () => {
    const { harness, el } = await open({ flags: 'error' });

    expect(el.querySelector('.contradictions .notice.error')?.textContent).toContain('Boom');
    expect(el.querySelector('.statements')?.textContent).toContain('I was home.');
    expect(flagButton(el)).not.toBeNull();
    expect(el.querySelector('app-accusation-form')).not.toBeNull();

    (el.querySelector('.contradictions button') as HTMLButtonElement).click();
    http.expectOne(FLAGS_URL).flush({ found: [], wrongFlagsLeft: 5 });
    harness.detectChanges();
    expect(el.querySelector('.contradictions .notice.error')).toBeNull();
    expect(el.querySelector('.contradictions')?.textContent).toContain('Nothing found yet');
  });

  // ---------- who may flag ----------

  it('offers a Flag button on each sentence while the case is open', async () => {
    const { el } = await open();

    expect(flagButton(el)?.textContent).toContain('Flag');
  });

  it('still offers flagging when the accusation attempts are used up', async () => {
    const { el } = await open({ status: locked });

    expect(flagButton(el)).not.toBeNull();
  });

  it('hides flagging, and the section, for the author', async () => {
    const { el } = await open({ author: true });

    expect(flagButton(el)).toBeNull();
    expect(el.querySelector('.contradictions')).toBeNull();
  });

  it('hides flagging once the case is solved, but keeps the list of what was found', async () => {
    const { el } = await open({ status: solved, flags: { found: [{ statementId: 1, evidenceId: 21 }], wrongFlagsLeft: 5 } });

    expect(flagButton(el)).toBeNull();
    expect(el.querySelector('.contradictions')?.textContent).toContain('E01');
  });

  // ---------- the form ----------

  it('opens the form under the sentence and closes it with the same button', async () => {
    const { harness, el } = await open();

    flagButton(el)!.click();
    harness.detectChanges();
    expect(slot(el)).not.toBeNull();
    expect(flagButton(el)?.getAttribute('aria-expanded')).toBe('true');

    flagButton(el)!.click();
    harness.detectChanges();
    expect(slot(el)).toBeNull();
  });

  it('closes the form with Cancel and sends nothing', async () => {
    const { harness, el } = await open();
    flagButton(el)!.click();
    harness.detectChanges();

    (el.querySelector('.flag-slot button[type="button"]') as HTMLButtonElement).click();
    harness.detectChanges();

    expect(slot(el)).toBeNull();
    http.expectNone(FLAG_URL);
  });

  // ---------- the flag request ----------

  it('POSTs the statement id and the chosen evidence id', async () => {
    const { harness, el } = await open();
    openAndChoose(harness, el, 2);

    send(el).click();

    const req = http.expectOne(FLAG_URL);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ statementId: 1, evidenceId: 22 });
    req.flush({ correct: false, wrongFlagsLeft: 4 });
  });

  it('a correct flag closes the form, reloads my-flags and shows the pair in the list', async () => {
    const { harness, el } = await open();
    openAndChoose(harness, el);
    send(el).click();

    answerFlag(harness, { correct: true, wrongFlagsLeft: 5 });
    http.expectOne(FLAGS_URL).flush({ found: [{ statementId: 1, evidenceId: 21 }], wrongFlagsLeft: 5 });
    harness.detectChanges();

    expect(slot(el)).toBeNull();
    expect(el.querySelector('.contradictions')?.textContent).toContain('E01');
    expect(el.querySelector('.statements .statement.found')).not.toBeNull();
  });

  it('a wrong flag keeps the form open with a neutral notice and the flags left', async () => {
    const { harness, el } = await open();
    openAndChoose(harness, el);
    send(el).click();

    answerFlag(harness, { correct: false, wrongFlagsLeft: 4 });

    const outcome = el.querySelector('.flag-slot .outcome') as HTMLElement;
    expect(outcome.textContent).toContain('Not a contradiction. 4 wrong flags left.');
    expect(outcome.getAttribute('role')).toBe('status');
    expect(outcome.classList.contains('error')).toBe(false);
    expect(select(el).selectedIndex).toBe(1);
    expect(el.querySelector('.contradictions')?.textContent).toContain('4 of 5');   // updated without another request
  });

  it('says "1 wrong flag left" in the singular', async () => {
    const { harness, el } = await open({ flags: { found: [], wrongFlagsLeft: 2 } });
    openAndChoose(harness, el);
    send(el).click();

    answerFlag(harness, { correct: false, wrongFlagsLeft: 1 });

    expect(el.querySelector('.flag-slot .outcome')?.textContent).toContain('1 wrong flag left.');
  });

  it('a wrong flag never reveals the real pair or an explanation', async () => {
    const { harness, el } = await open();
    openAndChoose(harness, el);
    send(el).click();

    answerFlag(harness, { correct: false, wrongFlagsLeft: 4 });

    expect(el.querySelector('.statements')?.textContent?.toLowerCase()).not.toContain('explanation');
    expect(el.querySelector('.contradictions')?.textContent).toContain('Nothing found yet');
  });

  it('a 409 shows the message in red, then asks the server where the player stands', async () => {
    const { harness, el } = await open();
    openAndChoose(harness, el);
    send(el).click();

    answerFlag(harness, { detail: 'No flags left on this case' }, 409);
    http.expectOne(STATUS_URL).flush(open1);
    http.expectOne(FLAGS_URL).flush({ found: [], wrongFlagsLeft: 0 });
    harness.detectChanges();

    const outcome = el.querySelector('.flag-slot .outcome') as HTMLElement;
    expect(outcome.textContent).toContain('No flags left on this case');
    expect(outcome.getAttribute('role')).toBe('alert');
    expect(outcome.classList.contains('error')).toBe(true);
  });

  it('a 400 shows the message in red and keeps the form open', async () => {
    const { harness, el } = await open();
    openAndChoose(harness, el);
    send(el).click();

    answerFlag(harness, { detail: 'The evidence does not belong to this case' }, 400);

    expect(el.querySelector('.flag-slot .outcome.error')?.textContent).toContain('does not belong to this case');
    expect(slot(el)).not.toBeNull();
  });

  it('a 403 means the player wrote the case: the page switches to the author view', async () => {
    const { harness, el } = await open();
    openAndChoose(harness, el);
    send(el).click();

    answerFlag(harness, { detail: 'You cannot flag in your own case' }, 403);

    expect(flagButton(el)).toBeNull();
    expect(el.querySelector('.contradictions')).toBeNull();
  });

  it('a 401 says the session expired', async () => {
    const { harness, el } = await open();
    openAndChoose(harness, el);
    send(el).click();

    answerFlag(harness, { detail: 'Authentication required' }, 401);

    expect(el.querySelector('.flag-slot .outcome.error')?.textContent).toContain('Your session has expired');
  });

  it('cannot send the flag twice while the request runs', async () => {
    const { harness, el } = await open();
    openAndChoose(harness, el);
    send(el).click();
    harness.detectChanges();

    expect(send(el).disabled).toBe(true);
    send(el).click();   // ignored: expectOne below would fail with two requests
    http.expectOne(FLAG_URL).flush({ correct: false, wrongFlagsLeft: 4 });
  });
});
