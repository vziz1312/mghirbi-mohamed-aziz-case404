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
import { BoardService } from '../../core/services/board.service';
import { boardKey } from '../../core/utils/board-storage';
import { InvestigationComponent } from './investigation.component';

// The private case board on the page: the Pin buttons, the Board section and what is saved.
// (Loading, accusation and flags are in the other investigation specs.)

const caseFile: CaseFile = {
  id: 1, code: '001', title: 'The Last Photograph', category: 'Homicide', difficulty: 'MEDIUM', status: 'OPEN',
  location: 'Studio Moreau, Paris', incidentDate: '2026-10-30', victimName: 'Arthur Moreau', description: null,
  suspectCount: 1, evidenceCount: 2, authorUsername: null, playable: true,
};
const suspects: Suspect[] = [
  { id: 11, caseId: 1, name: 'Claire Dubois', role: 'Assistant', age: 29, connection: null, description: null, statement: null,
    statements: [{ id: 1, position: 1, text: 'I was home.' }, { id: 2, position: 2, text: 'I never touched the flash.' }] },
];
const exhibits: Evidence[] = [
  { id: 21, caseId: 1, code: 'E01', name: 'Darkroom access log', description: null, forensicFindings: null, type: 'DOCUMENT',
    content: { text: 'Log' } },
  { id: 22, caseId: 1, code: 'E02', name: 'Torn contact sheet', description: null, forensicFindings: null, type: 'PHOTO',
    content: { caption: 'A pale coat.' } },
];
const status: MyStatus = { attemptsUsed: 0, attemptsLeft: 3, solved: false, locked: false, pointsEarned: null };
const user: User = { id: 5, username: 'nora', email: 'nora@example.com', role: 'USER', createdAt: '2026-01-01T00:00:00Z' };

const KEY = boardKey('nora', 1);

describe('InvestigationComponent (case board)', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let el: HTMLElement;

  /**
   * Opens the page and answers its requests. `evidence: 'error'` makes the evidence load fail;
   * `signedIn: false` leaves nobody logged in; `author` makes the user the author of the case.
   */
  async function open(options: { author?: boolean; evidence?: 'error'; signedIn?: boolean; view?: 'board' | 'list' } = {}) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'cases/:id/investigate', component: InvestigationComponent }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: { currentUser: signal<User | null>(options.signedIn === false ? null : user), isLoggedIn: signal(true) },
        },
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
    http.expectOne('/api/cases/1/my-status').flush(status);
    http.expectOne('/api/cases/1/my-flags').flush({ found: [], wrongFlagsLeft: 5 });
    await harness.fixture.whenStable();
    harness.detectChanges();
    el = harness.routeNativeElement as HTMLElement;
    // The board opens on the wall. Most tests here are about the list, so they press List first
    // (`view: 'board'` stays on the wall). The author has no board, so there is no toggle to press.
    if (options.view !== 'board') {
      const list = Array.from(el.querySelectorAll<HTMLButtonElement>('app-case-board .views button')).find(
        (b) => b.textContent?.trim() === 'List',
      );
      list?.click();
      harness.detectChanges();
    }
  }

  const accessibleName = (node: Element) => {
    const copy = node.cloneNode(true) as Element;
    copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    return copy.textContent!.replace(/\s+/g, ' ').trim();
  };
  const statementPins = () =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('.statement > button')).filter((b) => b.textContent?.includes('Pin'));
  const evidencePins = () =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('.entry-head > button')).filter((b) => b.textContent?.includes('Pin'));
  const board = () => el.querySelector('app-case-board');
  const boardRows = () => Array.from(el.querySelectorAll('app-case-board [data-pin-row]'));
  const status$ = () => el.querySelector('app-case-board .status')?.textContent?.trim();
  const saved = () => JSON.parse(localStorage.getItem(KEY) ?? 'null');

  async function click(button: HTMLElement) {
    button.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  function choose(name: 'from' | 'to', label: string) {
    const select = el.querySelector<HTMLSelectElement>(`app-case-board select[formControlName="${name}"]`)!;
    select.selectedIndex = Array.from(select.options).findIndex((o) => o.textContent?.includes(label));
    select.dispatchEvent(new Event('change'));
    harness.detectChanges();
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => {
    http.verify();   // the board makes no request of its own
    vi.restoreAllMocks();
  });

  // ---------- where it is ----------

  it('puts the Board section after the Evidence and before the private notes', async () => {
    await open();

    const order = Array.from(el.querySelectorAll('section.evidence, app-case-board, section.notes')).map((n) =>
      n.tagName === 'APP-CASE-BOARD' ? 'board' : n.className.split(' ')[0],
    );
    expect(order).toEqual(['evidence', 'board', 'notes']);
  });

  it('puts a Pin button after Flag on every sentence and after Examine on every evidence row', async () => {
    await open();

    expect(statementPins().length).toBe(2);
    expect(evidencePins().length).toBe(2);
    const first = Array.from(el.querySelectorAll<HTMLButtonElement>('.statement > button')).map((b) => b.textContent?.trim().split(/\s+/)[0]);
    expect(first.slice(0, 2)).toEqual(['Flag', '[']);   // Flag first, then the mark and "Pin"
    const entry = Array.from(el.querySelectorAll<HTMLButtonElement>('.entry-head > button'));
    expect(entry[0].textContent).toContain('Examine');
  });

  it('names the buttons "Pin statement: <text>" and "Pin evidence: <code> <name>"', async () => {
    await open();

    expect(accessibleName(statementPins()[0])).toBe('Pin statement: I was home.');
    expect(accessibleName(evidencePins()[0])).toBe('Pin evidence: E01 Darkroom access log');
  });

  // ---------- who gets it ----------

  it('the author gets no board and no Pin button, and nothing is stored', async () => {
    await open({ author: true });

    expect(board()).toBeNull();
    expect(statementPins().length).toBe(0);
    expect(evidencePins().length).toBe(0);
    expect(localStorage.length).toBe(0);
    expect(TestBed.inject(BoardService).isOpen()).toBe(false);
  });

  it('nobody signed in: no board', async () => {
    await open({ signedIn: false });

    expect(board()).toBeNull();
    expect(statementPins().length).toBe(0);
  });

  it('does not open the board while the evidence did not load, and leaves what was saved alone', async () => {
    const before = JSON.stringify({ version: 1, pins: [{ kind: 'evidence', id: 21, note: 'keep me' }], links: [] });
    localStorage.setItem(KEY, before);

    await open({ evidence: 'error' });

    expect(board()).toBeNull();
    expect(TestBed.inject(BoardService).isOpen()).toBe(false);
    expect(localStorage.getItem(KEY)).toBe(before);   // a failed load is not "everything was deleted"
  });

  // ---------- pinning ----------

  it('Pin on a sentence adds a row, presses the button, announces it and saves it', async () => {
    await open();
    expect(boardRows().length).toBe(0);

    await click(statementPins()[0]);

    expect(boardRows().length).toBe(1);
    expect(boardRows()[0].textContent).toContain('Claire Dubois: "I was home."');
    expect(statementPins()[0].getAttribute('aria-pressed')).toBe('true');
    expect(statementPins()[1].getAttribute('aria-pressed')).toBe('false');
    expect(status$()).toBe('Pinned: Claire Dubois: "I was home.".');
    expect(saved().pins).toMatchObject([{ kind: 'statement', id: 1, note: '' }]);
  });

  it('Pin on an evidence row works the same way', async () => {
    await open();

    await click(evidencePins()[1]);

    expect(boardRows()[0].textContent).toContain('E02 · Torn contact sheet');
    expect(evidencePins()[1].getAttribute('aria-pressed')).toBe('true');
    expect(status$()).toBe('Pinned: E02 · Torn contact sheet.');
  });

  it('pressing Pin again unpins, and says so', async () => {
    await open();
    await click(statementPins()[0]);

    await click(statementPins()[0]);

    expect(boardRows().length).toBe(0);
    expect(statementPins()[0].getAttribute('aria-pressed')).toBe('false');
    expect(status$()).toBe('Unpinned: Claire Dubois: "I was home.".');
    expect(saved().pins).toEqual([]);
  });

  it('Unpin on the board releases the Pin button in the lists', async () => {
    await open();
    await click(evidencePins()[0]);
    expect(evidencePins()[0].getAttribute('aria-pressed')).toBe('true');

    await click(el.querySelector<HTMLButtonElement>('app-case-board button.unpin')!);

    expect(evidencePins()[0].getAttribute('aria-pressed')).toBe('false');
    expect(status$()).toBe('Unpinned: E01 · Darkroom access log.');
  });

  it('a note typed on the board is saved, and counted', async () => {
    await open();
    await click(statementPins()[0]);
    const box = el.querySelector<HTMLTextAreaElement>('app-case-board textarea')!;

    box.value = 'She says 21:30';
    box.dispatchEvent(new Event('input'));
    harness.detectChanges();

    expect(saved().pins[0].note).toBe('She says 21:30');
    expect(el.querySelector('app-case-board .counter')?.textContent?.trim()).toBe('14/280');
    expect(status$()).toBe('Pinned: Claire Dubois: "I was home.".');   // typing is not announced
  });

  // ---------- connecting ----------

  async function pinTwo() {
    await click(statementPins()[0]);
    await click(evidencePins()[0]);
  }

  it('connects two pins with the two selects and the Connect button, then announces and saves it', async () => {
    await open();
    await pinTwo();

    choose('from', 'I was home');
    choose('to', 'E01');
    await click(el.querySelector<HTMLButtonElement>('app-case-board form button[type="submit"]')!);

    expect(el.querySelectorAll('app-case-board [data-link-row]').length).toBe(1);
    expect(status$()).toBe('Connected: Claire Dubois: "I was home." with E01 · Darkroom access log.');
    expect(saved().links).toEqual([{ a: { kind: 'statement', id: 1 }, b: { kind: 'evidence', id: 21 } }]);
  });

  it('the same two pins in the other order are refused with a sentence, and no second line is drawn', async () => {
    await open();
    await pinTwo();
    choose('from', 'I was home');
    choose('to', 'E01');
    await click(el.querySelector<HTMLButtonElement>('app-case-board form button[type="submit"]')!);

    choose('from', 'E01');
    choose('to', 'I was home');
    await click(el.querySelector<HTMLButtonElement>('app-case-board form button[type="submit"]')!);

    expect(el.querySelectorAll('app-case-board [data-link-row]').length).toBe(1);
    expect(status$()).toBe('Already connected: E01 · Darkroom access log with Claire Dubois: "I was home.".');
  });

  it('a pin connected to itself is refused with a sentence', async () => {
    await open();
    await pinTwo();

    choose('from', 'E01');
    choose('to', 'E01');
    await click(el.querySelector<HTMLButtonElement>('app-case-board form button[type="submit"]')!);

    expect(el.querySelectorAll('app-case-board [data-link-row]').length).toBe(0);
    expect(status$()).toBe('Choose two different pins.');
  });

  it('Disconnect removes the line and says so', async () => {
    await open();
    await pinTwo();
    choose('from', 'I was home');
    choose('to', 'E01');
    await click(el.querySelector<HTMLButtonElement>('app-case-board form button[type="submit"]')!);

    await click(el.querySelector<HTMLButtonElement>('app-case-board button.disconnect')!);

    expect(el.querySelectorAll('app-case-board [data-link-row]').length).toBe(0);
    expect(status$()).toBe('Disconnected: Claire Dubois: "I was home." from E01 · Darkroom access log.');
    expect(saved().links).toEqual([]);
  });

  it('unpinning a pin removes its connection from the page too', async () => {
    await open();
    await pinTwo();
    choose('from', 'I was home');
    choose('to', 'E01');
    await click(el.querySelector<HTMLButtonElement>('app-case-board form button[type="submit"]')!);

    await click(statementPins()[0]);

    expect(el.querySelectorAll('app-case-board [data-link-row]').length).toBe(0);
    expect(saved().links).toEqual([]);
  });

  // ---------- what comes back from the browser ----------

  it('shows the saved board when the page opens, with its notes and connections', async () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        version: 1,
        pins: [{ kind: 'statement', id: 1, note: 'Says home' }, { kind: 'evidence', id: 21, note: '' }],
        links: [{ a: { kind: 'statement', id: 1 }, b: { kind: 'evidence', id: 21 } }],
      }),
    );

    await open();

    expect(boardRows().length).toBe(2);
    expect(el.querySelector<HTMLTextAreaElement>('app-case-board textarea')!.value).toBe('Says home');
    expect(el.querySelectorAll('app-case-board [data-link-row]').length).toBe(1);
    expect(statementPins()[0].getAttribute('aria-pressed')).toBe('true');
    expect(evidencePins()[0].getAttribute('aria-pressed')).toBe('true');
  });

  it('drops a saved pin whose statement or evidence no longer exists, with its connection', async () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        version: 1,
        pins: [{ kind: 'statement', id: 999, note: 'deleted line' }, { kind: 'evidence', id: 21, note: 'still here' }],
        links: [{ a: { kind: 'statement', id: 999 }, b: { kind: 'evidence', id: 21 } }],
      }),
    );

    await open();

    expect(boardRows().length).toBe(1);
    expect(boardRows()[0].textContent).toContain('E01 · Darkroom access log');
    expect(el.textContent).not.toContain('deleted line');
    expect(el.querySelectorAll('app-case-board [data-link-row]').length).toBe(0);
  });

  it('damaged saved data gives an empty board that still works', async () => {
    localStorage.setItem(KEY, '{not json');

    await open();

    expect(board()).not.toBeNull();
    expect(boardRows().length).toBe(0);
    await click(statementPins()[0]);
    expect(boardRows().length).toBe(1);
  });

  it('each user has their own board: a board saved by someone else is not shown', async () => {
    localStorage.setItem(
      boardKey('victor', 1),
      JSON.stringify({ version: 1, pins: [{ kind: 'evidence', id: 21, note: 'victor only' }], links: [] }),
    );

    await open();

    expect(boardRows().length).toBe(0);
    expect(el.textContent).not.toContain('victor only');
  });

  // ---------- blocked storage ----------

  it('with blocked storage the board still works and says it will not be saved', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });

    await open();
    await click(statementPins()[0]);

    expect(boardRows().length).toBe(1);
    expect(el.querySelector('app-case-board .notice')?.textContent).toContain('will not be saved in this browser');
  });

  // ---------- leaving the page ----------

  it('closes the board in memory when the page is destroyed, and keeps what is saved', async () => {
    await open();
    await click(statementPins()[0]);

    harness.fixture.destroy();

    expect(TestBed.inject(BoardService).isOpen()).toBe(false);
    expect(TestBed.inject(BoardService).pins()).toEqual([]);
    expect(saved().pins.length).toBe(1);
  });

  // ---------- the wall ----------

  describe('the wall', () => {
    const seed = () =>
      localStorage.setItem(
        KEY,
        JSON.stringify({
          version: 2,
          pins: [{ kind: 'statement', id: 1, note: 'Says home', x: 50, y: 40 }, { kind: 'evidence', id: 21, note: '', x: 10, y: 70 }],
          links: [],
        }),
      );
    const notes = () => Array.from(el.querySelectorAll<HTMLElement>('app-case-board app-board-note'));
    const press = (target: Element, key: string, init: KeyboardEventInit = {}) => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
      harness.detectChanges();
    };

    it('opens on the wall, with the saved notes at their saved places', async () => {
      seed();

      await open({ view: 'board' });

      expect(notes().length).toBe(2);
      expect(notes()[0].style.getPropertyValue('--x')).toBe('50');
      expect(notes()[1].style.getPropertyValue('--y')).toBe('70');
      expect(boardRows().length).toBe(0);
    });

    it('an arrow key moves the note, saves it once, and says where it went', async () => {
      seed();
      await open({ view: 'board' });
      const write = vi.spyOn(Storage.prototype, 'setItem');

      press(notes()[0], 'ArrowRight');

      expect(saved().pins[0]).toMatchObject({ kind: 'statement', id: 1, note: 'Says home', x: 52, y: 40 });
      expect(notes()[0].style.getPropertyValue('--x')).toBe('52');
      expect(write).toHaveBeenCalledTimes(1);
      expect(status$()).toBe('Moved Claire Dubois: "I was home." to 52% across, 40% down.');
    });

    it('a note at the edge says so and saves nothing', async () => {
      localStorage.setItem(KEY, JSON.stringify({ version: 2, pins: [{ kind: 'evidence', id: 21, note: '', x: 0, y: 30 }], links: [] }));
      await open({ view: 'board' });
      const write = vi.spyOn(Storage.prototype, 'setItem');

      press(notes()[0], 'ArrowLeft');

      expect(status$()).toBe('At the left edge of the board.');
      expect(write).not.toHaveBeenCalled();
    });

    it('pinning a new item puts a note on the wall at the next free place', async () => {
      await open({ view: 'board' });

      await click(statementPins()[0]);

      expect(notes().length).toBe(1);
      expect(notes()[0].style.getPropertyValue('--x')).toBe('4');
      expect(saved().pins[0]).toMatchObject({ x: 4, y: 4 });
    });

    it('a board saved before the wall (version 1) opens on the grid', async () => {
      localStorage.setItem(
        KEY,
        JSON.stringify({ version: 1, pins: [{ kind: 'statement', id: 1, note: '' }, { kind: 'evidence', id: 21, note: '' }], links: [] }),
      );

      await open({ view: 'board' });

      expect(notes().map((n) => [n.style.getPropertyValue('--x'), n.style.getPropertyValue('--y')])).toEqual([['4', '4'], ['27', '4']]);
    });

    it('the List view still shows what the wall moved, with its connections', async () => {
      seed();
      await open({ view: 'board' });
      press(notes()[0], 'ArrowDown');

      Array.from(el.querySelectorAll<HTMLButtonElement>('app-case-board .views button')).find((b) => b.textContent?.trim() === 'List')!.click();
      harness.detectChanges();

      expect(boardRows().length).toBe(2);
      expect(saved().pins[0]).toMatchObject({ y: 42 });
    });

    const panelButton = (text: string) =>
      Array.from(el.querySelectorAll<HTMLButtonElement>('app-board-surface .panel button')).find((b) => b.textContent?.trim().startsWith(text))!;

    it('Connect to… then the second note ties a string: it is saved and announced, and the List view lists it', async () => {
      seed();
      await open({ view: 'board' });

      press(notes()[0], 'Enter');
      await click(panelButton('Connect to…'));
      expect(status$()).toBe('Choose the second note, Escape to cancel.');
      press(notes()[1], 'Enter');

      expect(saved().links).toEqual([{ a: { kind: 'statement', id: 1 }, b: { kind: 'evidence', id: 21 } }]);
      expect(status$()).toBe('Connected: Claire Dubois: "I was home." with E01 · Darkroom access log.');
      expect(el.querySelector('app-board-surface .tied-to')?.textContent).toBe('Tied to E01 · Darkroom access log');
    });

    it('a pair that is already connected is said so, and nothing is saved twice', async () => {
      localStorage.setItem(
        KEY,
        JSON.stringify({
          version: 2,
          pins: [{ kind: 'statement', id: 1, note: '', x: 50, y: 40 }, { kind: 'evidence', id: 21, note: '', x: 10, y: 70 }],
          links: [{ a: { kind: 'evidence', id: 21 }, b: { kind: 'statement', id: 1 } }],
        }),
      );
      await open({ view: 'board' });

      press(notes()[0], 'Enter');
      await click(panelButton('Connect to…'));
      press(notes()[1], 'Enter');

      expect(status$()).toBe('Already connected: Claire Dubois: "I was home." with E01 · Darkroom access log.');
      expect(saved().links.length).toBe(1);
    });

    it('Cut string to … removes the connection from the board, from the list and from the saved data', async () => {
      localStorage.setItem(
        KEY,
        JSON.stringify({
          version: 2,
          pins: [{ kind: 'statement', id: 1, note: '', x: 50, y: 40 }, { kind: 'evidence', id: 21, note: '', x: 10, y: 70 }],
          links: [{ a: { kind: 'statement', id: 1 }, b: { kind: 'evidence', id: 21 } }],
        }),
      );
      await open({ view: 'board' });

      press(notes()[0], 'Enter');
      await click(panelButton('Cut string to'));

      expect(saved().links).toEqual([]);
      expect(status$()).toBe('Disconnected: Claire Dubois: "I was home." from E01 · Darkroom access log.');
      expect(el.querySelector('app-board-surface .tied')).toBeNull();
    });

    it('Unpin in the panel unpins the note, announces it and releases the Pin button', async () => {
      seed();
      await open({ view: 'board' });

      press(notes()[1], 'Enter');
      await click(panelButton('Unpin'));

      expect(saved().pins.map((p: { id: number }) => p.id)).toEqual([1]);
      expect(status$()).toBe('Unpinned: E01 · Darkroom access log.');
      expect(notes().length).toBe(1);
      expect(evidencePins()[0].getAttribute('aria-pressed')).toBe('false');
    });
  });
});
