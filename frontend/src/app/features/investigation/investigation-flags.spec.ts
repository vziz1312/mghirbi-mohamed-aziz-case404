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

// The contradiction flags on the page: the section, the Investigation room and the flag request.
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
const FOUND: MyFlags = { found: [{ statementId: 1, evidenceId: 21 }], wrongFlagsLeft: 4 };

describe('InvestigationComponent (contradiction flags)', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let el: HTMLElement;

  /** `flags` is how my-flags answers: a list, or 'error'. A solved status also asks my-solution (answered empty here). */
  async function open(
    options: { author?: boolean; status?: MyStatus; flags?: MyFlags | 'error'; evidence?: 'error' } = {},
  ) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'cases/:id/investigate', component: InvestigationComponent }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { currentUser: signal<User | null>(user), isLoggedIn: signal(true) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/cases/1/investigate');
    http.expectOne('/api/cases/1').flush({ ...caseFile, authorUsername: options.author ? 'nora' : null });
    http.expectOne('/api/suspects?caseId=1').flush(suspects);
    const evidenceRequest = http.expectOne('/api/evidence?caseId=1');
    if (options.evidence === 'error') {
      evidenceRequest.flush({ detail: 'Boom' }, { status: 500, statusText: 'Error' });
    } else {
      evidenceRequest.flush(exhibits);
    }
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
    el = harness.routeNativeElement as HTMLElement;
  }

  const find = <T extends HTMLElement = HTMLElement>(selector: string) => el.querySelector(selector) as T | null;
  const roomButton = () => find<HTMLButtonElement>('.room-button');
  const room = () => find('app-investigation-room-dialog');
  const inRoom = <T extends HTMLElement = HTMLElement>(selector: string) =>
    find<T>(`app-investigation-room-dialog ${selector}`);
  const statement = () => inRoom<HTMLButtonElement>('[data-statement-id="1"]')!;
  const presentButton = (evidenceId: number) => inRoom<HTMLButtonElement>(`[data-evidence-id="${evidenceId}"]`);
  const message = () => inRoom('[role="status"]')?.textContent?.trim();
  const alert = () => inRoom('[role="alert"]')?.textContent?.trim() ?? null;
  const lostDots = () => el.querySelectorAll('app-investigation-room-dialog .dot.lost').length;
  const stamp = () => inRoom('.stamp');

  function click(button: HTMLElement | null) {
    button!.click();
    harness.detectChanges();
  }

  /** Opens the room and picks the only statement. */
  function pick() {
    click(roomButton());
    click(statement());
  }

  const present = (evidenceId = 21) => click(presentButton(evidenceId));

  function answerFlag(body: object, code = 200) {
    http.expectOne(FLAG_URL).flush(body, { status: code, statusText: code === 200 ? 'OK' : 'Error' });
    harness.detectChanges();
  }

  function answerFlags(flags: MyFlags) {
    http.expectOne(FLAGS_URL).flush(flags);
    harness.detectChanges();
  }

  afterEach(() => http.verify());

  // ---------- the section ----------

  it('shows the "Contradictions found" section with the pair the server confirmed', async () => {
    await open({ flags: FOUND });

    const section = find('.contradictions')!;
    expect(section.querySelector('h2')?.textContent).toContain('Contradictions found');
    expect(section.textContent).toContain('I was home.');
    expect(section.textContent).toContain('E01');
    expect(section.textContent).toContain('4 of 5');
  });

  it('puts the brass marker on the found sentence only', async () => {
    await open({ flags: FOUND });

    expect(find('.statements .statement.found')).not.toBeNull();
    expect(find('.statements .found-tag')?.textContent).toContain('Contradiction found');
  });

  it('a failing my-flags only breaks its own section; the room says so, and Try again reloads', async () => {
    await open({ flags: 'error' });

    expect(find('.contradictions .notice.error')?.textContent).toContain('Boom');
    expect(find('.statements')?.textContent).toContain('I was home.');
    expect(find('app-accusation-form')).not.toBeNull();
    pick();
    expect(alert()).toBe('Boom');
    present(); // nothing is sent: afterEach verifies

    click(inRoom('.retry'));
    answerFlags({ found: [], wrongFlagsLeft: 5 });
    expect(alert()).toBeNull();
    expect(find('.contradictions')?.textContent).toContain('Nothing found yet');
    expect(presentButton(21)?.getAttribute('aria-disabled')).toBe('false');
  });

  // ---------- who gets the room ----------

  it('has no dialog until the button is pressed, and no Flag button anywhere', async () => {
    await open();

    expect(room()).toBeNull();
    expect(roomButton()?.textContent?.trim()).toBe('Investigation room');
    expect(el.textContent).not.toContain('Flag');

    click(roomButton());
    expect(room()).not.toBeNull();
  });

  it('can present while the case is open', async () => {
    await open();
    pick();

    expect(presentButton(21)?.getAttribute('aria-disabled')).toBe('false');
  });

  it('can still present when the accusation attempts are used up', async () => {
    await open({ status: locked });
    pick();

    expect(presentButton(21)?.getAttribute('aria-disabled')).toBe('false');
  });

  it('gives the author no room and no section', async () => {
    await open({ author: true });

    expect(roomButton()).toBeNull();
    expect(find('.contradictions')).toBeNull();
  });

  it('opens read only once the case is solved, with the stamp, and keeps the list', async () => {
    await open({ status: solved, flags: FOUND });
    click(roomButton());

    expect(stamp()?.textContent?.trim()).toBe('LIAR');
    expect(presentButton(21)).toBeNull();
    expect(message()).toBe('Case solved. Read only.');
    expect(find('.contradictions')?.textContent).toContain('E01');
  });

  it('keeps the button off while the evidence is not loaded', async () => {
    await open({ evidence: 'error' });

    expect(roomButton()?.disabled).toBe(true);
  });

  // ---------- closing ----------

  it('Close removes the dialog and sends nothing', async () => {
    await open();
    pick();

    click(inRoom('.close'));

    expect(room()).toBeNull();
    http.expectNone(FLAG_URL);
  });

  it('Escape removes the dialog', async () => {
    await open();
    click(roomButton());

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    harness.detectChanges();

    expect(room()).toBeNull();
  });

  // ---------- the flag request ----------

  it('POSTs the statement id and the presented evidence id', async () => {
    await open();
    pick();

    present(22);

    const req = http.expectOne(FLAG_URL);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ statementId: 1, evidenceId: 22 });
    req.flush({ correct: false, wrongFlagsLeft: 4 });
  });

  it('a right pair stamps the statement at once, then reloads my-flags for the list', async () => {
    await open();
    pick();
    present();

    answerFlag({ correct: true, wrongFlagsLeft: 5 });

    expect(stamp()?.textContent?.trim()).toBe('LIAR');
    expect(statement().classList).toContain('broken');
    expect(message()).toBe('That story just broke.');
    answerFlags({ found: [{ statementId: 1, evidenceId: 21 }], wrongFlagsLeft: 5 });
    expect(find('.contradictions')?.textContent).toContain('E01');
    expect(find('.statements .statement.found')).not.toBeNull();
  });

  it('keeps the stamp and the list when the reload after a right pair fails', async () => {
    await open();
    pick();
    present();
    answerFlag({ correct: true, wrongFlagsLeft: 5 });

    http.expectOne(FLAGS_URL).flush({ detail: 'Boom' }, { status: 500, statusText: 'Error' });
    harness.detectChanges();

    expect(stamp()).not.toBeNull();
    expect(find('.contradictions')?.textContent).toContain('E01');
    expect(find('.contradictions .notice.error')).toBeNull();
  });

  it('a wrong pair takes one credibility, with no stamp', async () => {
    await open();
    pick();
    present();

    answerFlag({ correct: false, wrongFlagsLeft: 4 });

    expect(message()).toBe('That proves nothing. Credibility lost.');
    expect(lostDots()).toBe(1);
    expect(stamp()).toBeNull();
    expect(alert()).toBeNull();
    expect(statement().getAttribute('aria-pressed')).toBe('true');
    expect(find('.contradictions')?.textContent).toContain('4 of 5'); // updated without another request
  });

  it('a pair already tried leaves the count as it was, and says so', async () => {
    await open({ flags: { found: [], wrongFlagsLeft: 4 } });
    pick();
    present();

    answerFlag({ correct: false, wrongFlagsLeft: 4 });

    expect(message()).toBe('Already tried. No credibility lost.');
    expect(lostDots()).toBe(1);
  });

  it('after the last credibility nothing more can be presented', async () => {
    await open({ flags: { found: [], wrongFlagsLeft: 1 } });
    pick();
    expect(inRoom('.dots')?.getAttribute('aria-label')).toBe('1 of 5 credibility left');
    present();

    answerFlag({ correct: false, wrongFlagsLeft: 0 });

    expect(message()).toBe('Your credibility is gone. The suspects stop talking.');
    present(22); // nothing is sent: afterEach verifies
    expect(presentButton(22)?.getAttribute('aria-disabled')).toBe('true');
  });

  it('a wrong pair never reveals the real pair or an explanation', async () => {
    await open();
    pick();
    present();

    answerFlag({ correct: false, wrongFlagsLeft: 4 });

    expect(room()?.textContent?.toLowerCase()).not.toContain('explanation');
    expect(find('.contradictions')?.textContent).toContain('Nothing found yet');
  });

  // ---------- the outcome is not kept ----------

  it('forgets the last outcome when the room is opened again', async () => {
    await open();
    pick();
    present();
    answerFlag({ correct: false, wrongFlagsLeft: 4 });

    click(inRoom('.close'));
    pick();

    expect(message()).toBe('Now present the evidence that breaks it.');
  });

  it('clears the last outcome before the next request', async () => {
    await open();
    pick();
    present();
    answerFlag({ detail: 'The evidence does not belong to this case' }, 400);
    expect(alert()).not.toBeNull();

    present(22);

    expect(alert()).toBeNull();
    answerFlag({ correct: false, wrongFlagsLeft: 4 });
  });

  // ---------- refused requests ----------

  it('a 409 shows the message in red, then asks the server where the player stands', async () => {
    await open();
    pick();
    present();

    answerFlag({ detail: 'No flags left on this case' }, 409);
    http.expectOne(STATUS_URL).flush(open1);
    answerFlags({ found: [], wrongFlagsLeft: 0 });

    expect(alert()).toBe('No flags left on this case');
    expect(inRoom('[role="alert"]')?.classList).toContain('error');
    expect(lostDots()).toBe(5);
  });

  it('a 400 shows the message in red, keeps the selection and takes no credibility', async () => {
    await open();
    pick();
    present();

    answerFlag({ detail: 'The evidence does not belong to this case' }, 400);

    expect(alert()).toContain('does not belong to this case');
    expect(statement().getAttribute('aria-pressed')).toBe('true');
    expect(lostDots()).toBe(0);
  });

  it('a 403 means the player wrote the case: the room closes and the page switches to the author view', async () => {
    await open();
    pick();
    present();

    answerFlag({ detail: 'You cannot flag in your own case' }, 403);

    expect(room()).toBeNull();
    expect(roomButton()).toBeNull();
    expect(find('.contradictions')).toBeNull();
    expect(find('.desk')?.textContent).toContain('You wrote this case');
  });

  it('a 401 says the session expired', async () => {
    await open();
    pick();
    present();

    answerFlag({ detail: 'Authentication required' }, 401);

    expect(alert()).toContain('Your session has expired');
  });

  it('cannot send the flag twice while the request runs', async () => {
    await open();
    pick();
    present();

    expect(presentButton(21)?.getAttribute('aria-disabled')).toBe('true');
    present(); // ignored: expectOne below would fail with two requests
    http.expectOne(FLAG_URL).flush({ correct: false, wrongFlagsLeft: 4 });
  });
});
