import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { User } from '../../core/models/auth.model';
import { CaseFile } from '../../core/models/case-file.model';
import { Evidence } from '../../core/models/evidence.model';
import { MyStatus } from '../../core/models/investigation.model';
import { Suspect } from '../../core/models/suspect.model';
import { AuthService } from '../../core/services/auth.service';
import { add, emptyBoard } from './investigation-board/board-state';
import { BOARD_SAVE_DELAY, InvestigationComponent } from './investigation.component';

// The Investigation board on the page: its button, loading and saving, and that it touches nothing else.
// (The dialog itself is tested in investigation-board/. Loading, accusation and flags are elsewhere.)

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
  authorUsername: null,
  playable: true,
};
const suspects: Suspect[] = [
  {
    id: 11,
    caseId: 1,
    name: 'Claire Dubois',
    role: 'Assistant',
    age: 29,
    connection: null,
    description: null,
    statement: null,
    statements: [{ id: 1, position: 1, text: 'I was home.' }],
  },
];
const exhibits: Evidence[] = [
  {
    id: 21,
    caseId: 1,
    code: 'E01',
    name: 'Darkroom access log',
    description: null,
    forensicFindings: null,
    type: 'DOCUMENT',
    content: { text: 'Log' },
  },
];
const open_: MyStatus = {
  attemptsUsed: 0,
  attemptsLeft: 3,
  solved: false,
  locked: false,
  pointsEarned: null,
};
const user: User = {
  id: 5,
  username: 'nora',
  email: 'nora@example.com',
  role: 'USER',
  createdAt: '2026-01-01T00:00:00Z',
};

const KEY = 'case404.investigation-board.nora.1';

@Component({ template: '' })
class ElsewhereComponent {}

describe('InvestigationComponent (investigation board)', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let el: HTMLElement;

  /** Opens the page and answers its requests. */
  async function open(
    options: {
      author?: boolean;
      status?: MyStatus | 'error';
      evidence?: 'error';
      signedIn?: boolean;
    } = {},
  ) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'cases/:id/investigate', component: InvestigationComponent },
          { path: 'elsewhere', component: ElsewhereComponent },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            currentUser: signal<User | null>(options.signedIn === false ? null : user),
            isLoggedIn: signal(true),
          },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/cases/1/investigate');
    const failure = { status: 500, statusText: 'Error' };
    http
      .expectOne('/api/cases/1')
      .flush({ ...caseFile, authorUsername: options.author ? 'nora' : null });
    http.expectOne('/api/suspects?caseId=1').flush(suspects);
    const evidenceRequest = http.expectOne('/api/evidence?caseId=1');
    if (options.evidence === 'error') {
      evidenceRequest.flush({ detail: 'Boom' }, failure);
    } else {
      evidenceRequest.flush(exhibits);
    }
    const status = options.status ?? open_;
    const statusRequest = http.expectOne('/api/cases/1/my-status');
    if (status === 'error') {
      statusRequest.flush({ detail: 'Boom' }, failure);
    } else {
      statusRequest.flush(status);
    }
    http.expectOne('/api/cases/1/my-flags').flush({ found: [], wrongFlagsLeft: 4 });
    if (status !== 'error' && status.solved) {
      http
        .expectOne('/api/cases/1/my-solution')
        .flush({ pointsEarned: 20, explanation: 'Why.', keyEvidenceIds: [21], culpritId: 11 });
    }
    await harness.fixture.whenStable();
    harness.detectChanges();
    el = harness.routeNativeElement as HTMLElement;
  }

  const find = (selector: string) => el.querySelector<HTMLElement>(selector);
  const boardButton = () => find('.board-button') as HTMLButtonElement | null;
  const roomButton = () => find('.room-button') as HTMLButtonElement | null;
  const dialog = () => find('app-investigation-board-dialog');
  const room = () => find('app-investigation-room-dialog');
  const cards = () => Array.from(el.querySelectorAll('app-board-card'));
  const saved = () => JSON.parse(localStorage.getItem(KEY) ?? 'null');
  const notice = () => find('app-investigation-board-dialog .not-saved');

  function click(element: Element) {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    harness.detectChanges();
  }

  function press(target: EventTarget, key: string) {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    harness.detectChanges();
  }

  /** Puts a card on the board with the keyboard: no layout is needed for that. */
  const place = (entry: string) => press(find(`[data-tray="${entry}"]`)!, 'Enter');

  function type(text: string) {
    const field = find('app-board-card textarea') as HTMLTextAreaElement;
    field.value = text;
    field.dispatchEvent(new Event('input'));
    harness.detectChanges();
  }

  const openBoard = () => click(boardButton()!);
  const closeBoard = () => click(find('app-investigation-board-dialog .close')!);
  const wait = (ms: number) => {
    vi.advanceTimersByTime(ms);
    harness.detectChanges();
  };

  beforeEach(() => localStorage.clear());
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    http.verify();
  });

  describe('the button', () => {
    it.each<[string, MyStatus]>([
      ['the case is open', open_],
      ['no attempt is left', { ...open_, attemptsUsed: 3, attemptsLeft: 0, locked: true }],
      ['the case is solved', { ...open_, solved: true, pointsEarned: 20 }],
    ])('is next to the room button when %s', async (_, status) => {
      await open({ status });

      expect(roomButton()).not.toBeNull();
      expect(boardButton()?.textContent?.trim()).toBe('Investigation board');
      expect(boardButton()?.previousElementSibling).toBe(roomButton());
    });

    it.each([
      ['the author', { author: true }],
      ['a status that did not load', { status: 'error' as const }],
    ])('is not shown, like the room button, to %s', async (_, options) => {
      await open(options);

      expect(roomButton()).toBeNull();
      expect(boardButton()).toBeNull();
    });

    it('is off until the suspects and the evidence are both loaded', async () => {
      await open({ evidence: 'error' });

      expect(boardButton()!.disabled).toBe(true);
    });

    it('is off while nobody is known to be signed in: there is no one to save for', async () => {
      await open({ signedIn: false });

      expect(boardButton()!.disabled).toBe(true);
    });

    it('replaced the old case board: no board section and no Pin button', async () => {
      await open();

      expect(find('app-case-board')).toBeNull();
      const pins = Array.from(el.querySelectorAll('button')).filter((b) =>
        /\bpin\b/i.test(b.textContent ?? ''),
      );
      expect(pins).toEqual([]);
    });
  });

  describe('opening and loading', () => {
    it('opens the dialog with the suspects and evidence of the page, and closes it', async () => {
      await open();
      expect(dialog()).toBeNull();

      openBoard();
      expect(dialog()!.textContent).toContain('Claire Dubois');
      expect(dialog()!.textContent).toContain('E01');

      closeBoard();
      expect(dialog()).toBeNull();
    });

    it('shows the board saved for this user and case', async () => {
      const board = add(emptyBoard(), { kind: 'evidence', refId: 21 }, 40, 50);
      localStorage.setItem(KEY, JSON.stringify(board));
      await open();

      openBoard();

      expect(cards().length).toBe(1);
      expect(cards()[0].textContent).toContain('E01');
    });

    it('drops a saved card whose suspect no longer exists', async () => {
      const board = add(emptyBoard(), { kind: 'suspect', refId: 999 }, 40, 50);
      localStorage.setItem(KEY, JSON.stringify(board));
      await open();

      openBoard();

      expect(cards()).toEqual([]);
    });
  });

  describe('saving', () => {
    async function writing() {
      await open();
      openBoard();
      place('note');
      const setItem = vi.spyOn(Storage.prototype, 'setItem');
      closeBoard(); // saves the new empty note
      openBoard();
      setItem.mockClear();
      vi.useFakeTimers();
      return setItem;
    }

    it('waits until the typing pauses, then writes once', async () => {
      const setItem = await writing();

      type('W');
      wait(BOARD_SAVE_DELAY - 1);
      type('Who');
      wait(BOARD_SAVE_DELAY - 1);
      expect(setItem).not.toHaveBeenCalled();

      wait(1);
      expect(setItem).toHaveBeenCalledTimes(1);
      expect(saved().cards[0].text).toBe('Who');
    });

    it.each<[string, () => void]>([
      ['the dialog is closed', () => closeBoard()],
      ['Escape closes the dialog', () => press(document.body, 'Escape')],
      ['the page is destroyed', () => harness.fixture.destroy()],
      ['the tab is closed or reloaded', () => window.dispatchEvent(new Event('pagehide'))],
    ])('writes at once when %s', async (_, leave) => {
      const setItem = await writing();

      type('last words');
      leave();

      expect(saved().cards[0].text).toBe('last words');
      vi.advanceTimersByTime(BOARD_SAVE_DELAY);
      expect(setItem).toHaveBeenCalledTimes(1); // not written a second time
    });

    it('writes nothing when nothing changed', async () => {
      const setItem = await writing();

      closeBoard();
      vi.advanceTimersByTime(BOARD_SAVE_DELAY);

      expect(setItem).not.toHaveBeenCalled();
    });
  });

  describe('when the browser refuses to save', () => {
    it('says so quietly in the dialog, with nothing in the console', async () => {
      await open();
      const console_ = (['log', 'warn', 'error'] as const).map((level) => vi.spyOn(console, level));
      const alert_ = vi.fn();
      vi.stubGlobal('alert', alert_);
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('full');
      });
      openBoard();
      vi.useFakeTimers();
      expect(notice()).toBeNull();

      place('note');
      wait(BOARD_SAVE_DELAY);

      expect(notice()!.textContent?.trim()).toBe('Not saved on this device');
      console_.forEach((spy) => expect(spy).not.toHaveBeenCalled());
      expect(alert_).not.toHaveBeenCalled();
      vi.unstubAllGlobals();
    });

    it('keeps the board in memory when it is closed and opened again', async () => {
      await open();
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('full');
      });
      openBoard();
      place('note');

      closeBoard();
      openBoard();

      expect(cards().length).toBe(1);
      expect(notice()).not.toBeNull();
    });

    it('removes the notice once a save works again', async () => {
      await open();
      const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('full');
      });
      openBoard();
      place('note');
      closeBoard();
      openBoard();

      setItem.mockRestore();
      place('note');
      closeBoard();
      openBoard();

      expect(notice()).toBeNull();
    });
  });

  describe('it touches nothing else', () => {
    it('makes no HTTP call: open, a whole session, close', async () => {
      await open();
      const fetchSpy = vi.spyOn(globalThis, 'fetch');
      const xhrOpen = vi.spyOn(XMLHttpRequest.prototype, 'open');
      const xhrSend = vi.spyOn(XMLHttpRequest.prototype, 'send');
      vi.useFakeTimers();

      openBoard();
      place('suspect:11');
      place('evidence:21');
      place('note');
      type('Was she there?');
      press(find('[data-card-key="suspect:11"]')!, 'ArrowRight');
      press(find('[data-card-key="suspect:11"]')!, 'c');
      press(find('[data-card-key="evidence:21"]')!, 'Enter');
      click(find('[data-kind="conflict"]')!);
      wait(BOARD_SAVE_DELAY);
      click(find('app-board-trail .clear')!);
      click(find('app-board-trail .confirm')!);
      closeBoard();
      wait(BOARD_SAVE_DELAY);

      expect(saved()).toEqual(emptyBoard()); // the session did reach the storage
      http.expectNone(() => true);
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(xhrOpen).not.toHaveBeenCalled();
      expect(xhrSend).not.toHaveBeenCalled();
    });

    it('leaves the room as it was: closed while the board is used, and usable after', async () => {
      await open();

      openBoard();
      place('suspect:11');
      expect(room()).toBeNull();
      closeBoard();

      click(roomButton()!);
      expect(dialog()).toBeNull();
      expect(room()!.querySelector('[aria-label="4 of 5 credibility left"]')).not.toBeNull();
      expect(room()!.querySelector('.statement')!.getAttribute('aria-pressed')).toBe('false');
    });

    it('does not show the case-solved overlay', async () => {
      await open({ status: { ...open_, solved: true, pointsEarned: 20 } });

      openBoard();
      place('suspect:11');
      closeBoard();

      expect(find('app-case-solved-overlay')).toBeNull();
    });
  });
});
