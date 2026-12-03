import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Evidence } from '../../../../core/models/evidence.model';
import { Suspect } from '../../../../core/models/suspect.model';
import { BoardStringsComponent } from '../board-strings/board-strings.component';
import {
  BOARD_WIDTH,
  BoardState,
  CARD_SIZES,
  MAX_LABEL_LENGTH,
  add,
  connect,
  emptyBoard,
  stringId,
} from '../board-state';
import { InvestigationBoardDialogComponent } from './board-dialog.component';

// Every field the board must NOT show holds the word SECRET.
const suspects: Suspect[] = [
  {
    id: 3,
    caseId: 1,
    name: 'Felix',
    role: 'SECRET-role',
    age: 987654,
    connection: 'SECRET-connection',
    description: 'SECRET-description',
    statement: 'SECRET-statement',
    statements: [{ id: 1, position: 1, text: 'SECRET-sentence' }],
  },
];

const evidence: Evidence[] = [
  {
    id: 7,
    caseId: 1,
    code: 'E07',
    name: 'Key card log',
    description: 'SECRET-evidence-description',
    forensicFindings: 'SECRET-findings',
    type: 'DOCUMENT',
    content: { text: 'SECRET-content' },
  },
];

const felixAndNote = add(
  add(emptyBoard(), { kind: 'suspect', refId: 3 }, 100, 100),
  { kind: 'note' },
  300,
  200,
);

describe('InvestigationBoardDialogComponent', () => {
  let fixture: ComponentFixture<InvestigationBoardDialogComponent>;
  let changes: BoardState[];
  let closed: number;

  const el = () => fixture.nativeElement as HTMLElement;
  const find = (selector: string) => el().querySelector(selector) as HTMLElement;
  const card = (key: string) => find(`[data-card-key="${key}"]`);
  const tray = (key: string) => find(`[data-tray="${key}"]`);
  const board = () => changes[changes.length - 1];
  const textarea = () => find('textarea') as HTMLTextAreaElement;
  const removeButton = () => find('[aria-label="Remove from the board"]');

  /** Plays the parent: every change is given back to the dialog. */
  function show(start: BoardState = emptyBoard()) {
    changes = [];
    closed = 0;
    fixture = TestBed.createComponent(InvestigationBoardDialogComponent);
    fixture.componentRef.setInput('caseCode', '001');
    fixture.componentRef.setInput('caseTitle', 'The Last Photograph');
    fixture.componentRef.setInput('suspects', suspects);
    fixture.componentRef.setInput('evidence', evidence);
    fixture.componentRef.setInput('board', start);
    fixture.componentInstance.boardChange.subscribe((next) => {
      changes.push(next);
      fixture.componentRef.setInput('board', next);
    });
    fixture.componentInstance.closed.subscribe(() => closed++);
    document.body.appendChild(el()); // focus only works in the document
    fixture.detectChanges();
    // jsdom does no layout: the board is placed at (200, 100) in a window 700 wide and 600 high
    place('.viewport', 200, 100, 700, 600);
    place('.surface', 200, 100, 960, 640);
  }

  function place(selector: string, left: number, top: number, width: number, height: number) {
    vi.spyOn(find(selector), 'getBoundingClientRect').mockReturnValue({
      left,
      top,
      right: left + width,
      bottom: top + height,
      width,
      height,
    } as DOMRect);
  }

  /** jsdom has no PointerEvent: a mouse event with the pointer type name is enough. */
  function pointer(target: EventTarget, type: string, x: number, y: number, button = 0) {
    target.dispatchEvent(
      new MouseEvent(type, { clientX: x, clientY: y, button, bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();
  }

  function drag(from: HTMLElement, startX: number, startY: number, x: number, y: number) {
    pointer(from, 'pointerdown', startX, startY);
    pointer(document, 'pointermove', x, y);
    pointer(document, 'pointerup', x, y);
  }

  function press(target: EventTarget, key: string) {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  }

  afterEach(() => {
    fixture.destroy();
    el().remove();
    vi.restoreAllMocks();
  });

  describe('the dialog', () => {
    it('is a modal dialog named after the case', () => {
      show();

      const dialog = find('[role="dialog"]');
      expect(dialog.getAttribute('aria-modal')).toBe('true');
      expect(find('h2').textContent).toContain('The Last Photograph');
    });

    it('takes the focus on Close and gives it back when it goes away', async () => {
      const opener = document.body.appendChild(document.createElement('button'));
      opener.focus();

      show();
      await fixture.whenStable();
      expect(document.activeElement).toBe(find('.close'));

      fixture.destroy();
      expect(document.activeElement).toBe(opener);
      opener.remove();
    });

    it('closes on the Close button and on Escape', () => {
      show();

      find('.close').click();
      press(document, 'Escape');

      expect(closed).toBe(2);
    });
  });

  describe('safety', () => {
    it('shows names, code and title only, in the tray and on the board', () => {
      show(
        add(
          add(emptyBoard(), { kind: 'suspect', refId: 3 }, 0, 0),
          { kind: 'evidence', refId: 7 },
          300,
          0,
        ),
      );

      expect(el().textContent).toContain('Felix');
      expect(el().textContent).toContain('E07');
      expect(el().textContent).toContain('Key card log');
      expect(el().innerHTML).not.toContain('SECRET');
      expect(el().innerHTML).not.toContain('987654');
    });

    it('has no pin button, no "+ note" button, no verdict and no accusation', () => {
      show(felixAndNote);

      const buttons = Array.from(el().querySelectorAll('button'), (b) => b.textContent ?? '');
      expect(buttons.filter((text) => /\bpin\b|\+\s*note|add note/i.test(text))).toEqual([]);
      expect(el().textContent).not.toMatch(/accus|liar|credibility|ready\?|prime suspect/i);
    });
  });

  describe('dragging from the tray', () => {
    it('puts a suspect where it was dropped, centred under the pointer', () => {
      show();

      drag(tray('suspect:3'), 20, 200, 500, 300);

      const size = CARD_SIZES.suspect;
      expect(board().cards).toEqual([
        {
          key: 'suspect:3',
          kind: 'suspect',
          refId: 3,
          x: 500 - 200 - size.width / 2,
          y: 300 - 100 - size.height / 2,
        },
      ]);
      expect(card('suspect:3').textContent).toContain('Felix');
    });

    it('puts an exhibit and a yellow note on the board', () => {
      show();

      drag(tray('evidence:7'), 20, 300, 400, 300);
      drag(tray('note'), 20, 100, 600, 400);

      expect(board().cards.map((c) => c.key)).toEqual(['evidence:7', 'note:1']);
      expect(card('note:1').classList).toContain('kind-note');
    });

    it('does nothing when it is dropped outside the board', () => {
      show();

      drag(tray('suspect:3'), 20, 200, 50, 300);

      expect(changes).toEqual([]);
    });

    it('does nothing when it is dropped on a part of the board that cannot be seen', () => {
      show();

      // inside the 960 wide board, right of the 700 wide window around it
      drag(tray('suspect:3'), 20, 200, 1000, 300);

      expect(changes).toEqual([]);
    });

    it('only a click, without a drag, places nothing', () => {
      show();

      drag(tray('suspect:3'), 20, 200, 20, 200);
      tray('note').click();

      expect(changes).toEqual([]);
    });

    it('marks what is on the board and does not let it be taken again', () => {
      show(felixAndNote);

      expect(tray('suspect:3').getAttribute('aria-disabled')).toBe('true');
      expect(tray('suspect:3').textContent).toContain('On board');
      expect(tray('note').getAttribute('aria-disabled')).toBeNull();
      drag(tray('suspect:3'), 20, 200, 500, 300);
      expect(changes).toEqual([]);
    });

    it('ignores another mouse button', () => {
      show();

      pointer(tray('suspect:3'), 'pointerdown', 20, 200, 2);
      pointer(document, 'pointerup', 500, 300);

      expect(changes).toEqual([]);
    });

    it('shows the name under the pointer while dragging, and Escape cancels the drag', () => {
      show();

      pointer(tray('suspect:3'), 'pointerdown', 20, 200);
      pointer(document, 'pointermove', 500, 300);
      expect(find('.ghost').textContent).toContain('Felix');

      press(document, 'Escape');
      expect(find('.ghost')).toBeNull();
      expect(closed).toBe(0);

      pointer(document, 'pointerup', 500, 300);
      expect(changes).toEqual([]);
    });
  });

  describe('moving a card', () => {
    it('follows the pointer, and tells the parent once, when it is released', () => {
      show(felixAndNote);

      pointer(card('suspect:3'), 'pointerdown', 310, 210);
      pointer(document, 'pointermove', 330, 260);
      expect(card('suspect:3').style.left).toBe('120px');
      expect(changes).toEqual([]);

      pointer(document, 'pointerup', 350, 270);

      expect(changes.length).toBe(1);
      expect(board().cards[0]).toMatchObject({ x: 140, y: 160 });
    });

    it('stays inside the board', () => {
      show(felixAndNote);

      drag(card('suspect:3'), 310, 210, 5000, -5000);

      expect(board().cards[0]).toMatchObject({ x: BOARD_WIDTH - CARD_SIZES.suspect.width, y: 0 });
    });

    it('goes back when the browser cancels the pointer', () => {
      show(felixAndNote);

      pointer(card('suspect:3'), 'pointerdown', 310, 210);
      pointer(document, 'pointermove', 400, 300);
      pointer(document, 'pointercancel', 400, 300);

      expect(card('suspect:3').style.left).toBe('100px');
      expect(changes).toEqual([]);
    });

    it('a click selects the card without moving it', () => {
      show(felixAndNote);

      drag(card('suspect:3'), 310, 210, 310, 210);

      expect(card('suspect:3').classList).toContain('selected');
      expect(changes).toEqual([]);
    });
  });

  describe('notes', () => {
    it('are written on in place', () => {
      show(felixAndNote);

      textarea().value = 'Who locked the door?';
      textarea().dispatchEvent(new Event('input'));

      expect(board().cards[1]).toMatchObject({ text: 'Who locked the door?' });
    });

    it('are not dragged by their text field', () => {
      show(felixAndNote);

      drag(textarea(), 310, 210, 500, 300);

      expect(changes).toEqual([]);
    });
  });

  describe('removing a card', () => {
    it('shows the x only on the selected card, and the x removes it', () => {
      show(felixAndNote);
      expect(removeButton()).toBeNull();

      pointer(card('suspect:3'), 'pointerdown', 310, 210);
      pointer(document, 'pointerup', 310, 210);
      expect(el().querySelectorAll('[aria-label="Remove from the board"]').length).toBe(1);
      removeButton().click();
      fixture.detectChanges();

      expect(board().cards.map((c) => c.key)).toEqual(['note:1']);
      expect(tray('suspect:3').getAttribute('aria-disabled')).toBe('false');
      expect(document.activeElement).toBe(find('.surface'));
    });

    it('removes the card on the Delete key', () => {
      show(felixAndNote);

      press(card('suspect:3'), 'Delete');

      expect(board().cards.map((c) => c.key)).toEqual(['note:1']);
    });

    it('does nothing on Delete while the focus is in the text field of a note', () => {
      show(felixAndNote);
      textarea().focus();
      fixture.detectChanges();

      press(textarea(), 'Delete');

      expect(changes).toEqual([]);
      expect(card('note:1')).not.toBeNull();
    });

    it('unselects on a click on the bare board', () => {
      show(felixAndNote);
      card('suspect:3').focus();
      fixture.detectChanges();

      pointer(find('.surface'), 'pointerdown', 800, 500);

      expect(removeButton()).toBeNull();
    });
  });

  // ----- strings, trail, keyboard -----

  const FELIX = 'suspect:3';
  const E07 = 'evidence:7';
  const ID = stringId(FELIX, E07);

  // on the board: Felix 100..260 x 100..180, E07 400..560 x 300..396, a note at 600, 100
  const felix = add(emptyBoard(), { kind: 'suspect', refId: 3 }, 100, 100);
  const withExhibit = add(felix, { kind: 'evidence', refId: 7 }, 400, 300);
  const threeCards = add(withExhibit, { kind: 'note' }, 600, 100);
  const tied = connect(threeCards, FELIX, E07);

  const tag = () => find(`[data-string-id="${ID}"]`) as HTMLButtonElement;
  const hit = () => find(`[data-hit="${ID}"]`);
  const editor = () => find('app-board-string-editor');
  const labelField = () => find('app-board-string-editor input') as HTMLInputElement;
  const kindButton = (kind: string) => find(`[data-kind="${kind}"]`) as HTMLButtonElement;
  const sentences = () =>
    Array.from(el().querySelectorAll('app-board-trail li'), (li) => li.textContent?.trim());
  const handle = (key: string) => card(key).querySelector('.handle') as HTMLElement;

  function click(element: Element) {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
  }

  function type(field: HTMLInputElement | HTMLTextAreaElement, value: string) {
    field.value = value;
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  /** The surface starts at (200, 100) of the window: board (x, y) is window (x + 200, y + 100). */
  const dragString = (from: string, boardX: number, boardY: number) =>
    drag(handle(from), 460, 240, boardX + 200, boardY + 100);

  /** For the keys that move the focus once the new board has been drawn. */
  async function key(target: HTMLElement, name: string) {
    press(target, name);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  /** The compiled CSS of a component: jsdom does not apply styles, so the rules are read. */
  const cssOf = (component: Type<unknown>) =>
    (component as unknown as { ɵcmp: { styles: string[] } }).ɵcmp.styles.join('');

  describe('tying a string by dragging', () => {
    it('ties a "question" from the handle of one card to another, and opens its editor', () => {
      show(threeCards);

      dragString(FELIX, 480, 340);

      expect(board().strings).toEqual([{ from: FELIX, to: E07, kind: 'question', label: '' }]);
      expect(tag().textContent).toContain('Question');
      expect(editor()).not.toBeNull();
    });

    it('does not move the card it is dragged from', () => {
      show(threeCards);

      dragString(FELIX, 480, 340);

      expect(board().cards).toEqual(threeCards.cards);
    });

    it('shows a line under the pointer while dragging', () => {
      show(threeCards);

      pointer(handle(FELIX), 'pointerdown', 460, 240);
      pointer(document, 'pointermove', 500, 300);

      const line = find('.draft');
      expect([line.getAttribute('x2'), line.getAttribute('y2')]).toEqual(['300', '200']);
    });

    it.each([
      ['the bare board', 300, 500],
      ['outside the board', -150, 200],
      ['the card it started from', 150, 130],
    ])('ties nothing when released on %s', (_, x, y) => {
      show(threeCards);

      dragString(FELIX, x, y);

      expect(changes).toEqual([]);
      expect(el().querySelector('[data-string-id]')).toBeNull();
    });

    it('keeps one string per pair: dragging again opens the one that is there', () => {
      show(tied);

      dragString(FELIX, 480, 340);

      expect(changes).toEqual([]);
      expect(editor()).not.toBeNull();
    });
  });

  describe('editing a string', () => {
    it('is selected by a click on its wide invisible line, or on its tag', () => {
      show(tied);
      expect(editor()).toBeNull();

      click(hit());
      expect(editor()).not.toBeNull();
      expect(tag().getAttribute('aria-pressed')).toBe('true');

      pointer(find('.surface'), 'pointerdown', 800, 600);
      expect(editor()).toBeNull();
      click(tag());
      expect(editor()).not.toBeNull();
    });

    it('takes the focus into the editor, so the keyboard can use it', async () => {
      show(tied);

      click(tag()); // Enter on a button is a click
      await fixture.whenStable();

      expect(document.activeElement).toBe(kindButton('question'));
    });

    it('shows the three kinds, a label limited in length, and Delete', () => {
      show(tied);
      click(hit());

      const buttons = Array.from(editor().querySelectorAll('button'), (b) => b.textContent?.trim());
      expect(buttons).toEqual(['Conflict', 'Supports', 'Question', 'Delete']);
      expect(labelField().getAttribute('maxlength')).toBe(String(MAX_LABEL_LENGTH));
      expect(kindButton('question').getAttribute('aria-pressed')).toBe('true');
    });

    it('changes the kind and the label, and the trail follows', () => {
      show(tied);
      click(hit());

      click(kindButton('conflict'));
      type(labelField(), 'at 23:10');

      expect(board().strings[0]).toMatchObject({ kind: 'conflict', label: 'at 23:10' });
      expect(sentences()).toEqual(['Felix – conflict – E07 (at 23:10)']);
      expect(tag().getAttribute('aria-label')).toContain('Felix – conflict – E07');
    });

    it('Delete removes the string and keeps the cards', () => {
      show(tied);
      click(hit());

      click(find('app-board-string-editor .delete'));

      expect(board().strings).toEqual([]);
      expect(board().cards.length).toBe(3);
      expect(editor()).toBeNull();
      expect(document.activeElement).toBe(find('.surface'));
    });

    it('the lines move with a card being dragged', () => {
      show(tied);

      pointer(card(FELIX), 'pointerdown', 310, 210);
      pointer(document, 'pointermove', 330, 230);

      expect(hit().getAttribute('x1')).toBe(String(120 + CARD_SIZES.suspect.width / 2));
    });

    it('removing a card removes its strings from the board and the trail', () => {
      show(tied);

      press(card(FELIX), 'Delete');

      expect(el().querySelector('[data-hit]')).toBeNull();
      expect(sentences()).toEqual([]);
    });
  });

  describe('the string layer', () => {
    it('draws no string to a card that is not on the board', () => {
      show({ ...tied, cards: [tied.cards[0]] });

      expect(el().querySelectorAll('line, [data-string-id]').length).toBe(0);
      expect(sentences()).toEqual([]);
    });

    it('lies under the cards', () => {
      show(tied);

      const position = find('app-board-strings').compareDocumentPosition(card(FELIX));

      expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('lets the pointer through everywhere but on the wide lines and the tags', () => {
      const css = cssOf(BoardStringsComponent);

      expect(css).toMatch(/\.layer[^{]*\{[^}]*pointer-events:\s*none/);
      expect(css).toMatch(/\.hit[^{]*\{[^}]*stroke-width:\s*24[^}]*pointer-events:\s*stroke/);
      // nothing else changes it: the tags are ordinary buttons
      expect(css.match(/pointer-events/g)?.length).toBe(2);
    });
  });

  describe('my trail and "Clear board"', () => {
    const clear = () => find('app-board-trail .clear') as HTMLButtonElement;

    it('reads each string as a sentence, and nothing else', () => {
      show(connect(tied, 'note:1', FELIX));

      expect(sentences()).toEqual(['Felix – question – E07', 'Blank note – question – Felix']);
    });

    it('asks before clearing; "Keep" changes nothing', async () => {
      show(tied);

      click(clear());
      await fixture.whenStable();
      expect(document.activeElement).toBe(find('app-board-trail .keep'));
      click(find('app-board-trail .keep'));

      expect(changes).toEqual([]);
      expect(clear()).not.toBeNull();
    });

    it('clears every card and string once confirmed', () => {
      show(tied);

      click(clear());
      click(find('app-board-trail .confirm'));

      expect(board()).toEqual(emptyBoard());
      expect(clear().disabled).toBe(true);
    });

    it('Escape on the question answers "Keep" and leaves the board open', () => {
      show(tied);
      click(clear());

      press(find('app-board-trail .keep'), 'Escape');

      expect(clear()).not.toBeNull();
      expect(closed).toBe(0);
    });
  });

  describe('keyboard', () => {
    it.each(['suspect:3', 'evidence:7', 'note'])(
      'Enter on the tray entry %s places the card and focuses it',
      async (entry) => {
        show();

        await key(tray(entry), 'Enter');

        const placed = board().cards[0];
        expect(placed).toMatchObject({ x: 24, y: 24 });
        expect(document.activeElement).toBe(card(placed.key));
      },
    );

    it('cascades the cards placed one after the other', async () => {
      show();

      await key(tray('note'), 'Enter');
      await key(tray('note'), 'Enter');

      expect(board().cards.map((c) => [c.x, c.y])).toEqual([
        [24, 24],
        [56, 56],
      ]);
    });

    it('Enter does nothing on an entry that is already on the board', async () => {
      show(threeCards);

      await key(tray('suspect:3'), 'Enter');

      expect(changes).toEqual([]);
    });

    it('arrow keys move the card', () => {
      show(threeCards);

      press(card(FELIX), 'ArrowRight');
      press(card(FELIX), 'ArrowDown');
      press(card(FELIX), 'ArrowLeft');
      press(card(FELIX), 'ArrowUp');
      press(card(FELIX), 'ArrowUp');

      expect(board().cards[0]).toMatchObject({ x: 100, y: 90 });
    });

    it('arrows, C and Enter only type inside the text field of a note', () => {
      show(threeCards);

      for (const name of ['ArrowLeft', 'c', 'Enter']) {
        press(textarea(), name);
      }

      expect(changes).toEqual([]);
      expect(card('note:1').classList).not.toContain('linking');
    });

    it('C, then Enter on another card, ties a string and focuses its kind', async () => {
      show(threeCards);

      press(card(FELIX), 'c');
      expect(card(FELIX).classList).toContain('linking');
      expect(find('[role="status"]').textContent).toContain('String started');
      await key(card(E07), 'Enter');

      expect(board().strings).toEqual([{ from: FELIX, to: E07, kind: 'question', label: '' }]);
      expect(card(FELIX).classList).not.toContain('linking');
      expect(document.activeElement).toBe(kindButton('question'));
    });

    it('Enter on the starting card keeps waiting for another card', () => {
      show(threeCards);

      press(card(FELIX), 'c');
      press(card(FELIX), 'Enter');

      expect(changes).toEqual([]);
      expect(card(FELIX).classList).toContain('linking');
    });

    it('Escape cancels a string being tied without closing', () => {
      show(threeCards);
      press(card(FELIX), 'c');

      press(card(E07), 'Escape');
      press(card(E07), 'Enter');

      expect(changes).toEqual([]);
      expect(closed).toBe(0);
    });

    it('a first Escape in a note goes back to its card without closing', () => {
      show(threeCards);
      textarea().focus();
      fixture.detectChanges();

      press(textarea(), 'Escape');

      expect(closed).toBe(0);
      expect(document.activeElement).toBe(card('note:1'));
    });

    it('an Escape outside a text field closes the board', () => {
      show(threeCards);
      textarea().focus();
      press(textarea(), 'Escape');

      press(document.activeElement!, 'Escape');

      expect(closed).toBe(1);
    });

    it('Escape in the label field closes the editor, not the board', () => {
      show(tied);
      click(tag());
      labelField().focus();

      press(labelField(), 'Escape');

      expect(editor()).toBeNull();
      expect(closed).toBe(0);
      expect(document.activeElement).toBe(tag());

      press(tag(), 'Escape');
      expect(closed).toBe(1);
    });
  });

  describe('small screen', () => {
    let change: (event: { matches: boolean }) => void;

    function screen(matches: boolean) {
      vi.stubGlobal('matchMedia', () => ({
        matches,
        addEventListener: (_: string, listener: typeof change) => (change = listener),
        removeEventListener: () => undefined,
      }));
    }

    afterEach(() => vi.unstubAllGlobals());

    it('shows a message instead of the board, and can still be closed', () => {
      screen(true);
      // show() places the board for jsdom, and there is none here: only the component is built
      closed = 0;
      fixture = TestBed.createComponent(InvestigationBoardDialogComponent);
      fixture.componentRef.setInput('caseCode', '001');
      fixture.componentRef.setInput('caseTitle', 'The Last Photograph');
      fixture.componentRef.setInput('suspects', suspects);
      fixture.componentRef.setInput('evidence', evidence);
      fixture.componentRef.setInput('board', tied);
      fixture.componentInstance.closed.subscribe(() => closed++);
      fixture.detectChanges();

      expect(el().textContent).toContain('Use a larger screen');
      expect(el().querySelector('.surface, app-board-tray, app-board-trail')).toBeNull();
      click(find('.close'));
      expect(closed).toBe(1);
    });

    it('follows the window when it is resized', () => {
      screen(false);
      show(tied);
      expect(find('.surface')).not.toBeNull();

      change({ matches: true });
      fixture.detectChanges();

      expect(find('.surface')).toBeNull();
    });
  });

  describe('no network', () => {
    it('sends nothing during a whole session', async () => {
      TestBed.configureTestingModule({
        providers: [provideHttpClient(), provideHttpClientTesting()],
      });
      const http = TestBed.inject(HttpTestingController);
      const fetchSpy = vi.spyOn(globalThis, 'fetch');
      const open = vi.spyOn(XMLHttpRequest.prototype, 'open');
      const send = vi.spyOn(XMLHttpRequest.prototype, 'send');

      show();
      drag(tray('suspect:3'), 20, 200, 300, 200); // drag and drop from the tray
      await key(tray('evidence:7'), 'Enter'); // placing with the keyboard
      drag(tray('note'), 20, 100, 800, 500);
      type(textarea(), 'Was Felix there?');
      press(card(FELIX), 'ArrowRight');
      drag(card(FELIX), 300, 200, 340, 240);
      press(card(FELIX), 'c');
      await key(card(E07), 'Enter');
      click(kindButton('conflict'));
      type(labelField(), 'the log');
      click(find('app-board-string-editor .delete'));
      press(card('note:1'), 'c');
      await key(card(FELIX), 'Enter');
      press(card(FELIX), 'Delete');
      click(find('app-board-trail .clear'));
      click(find('app-board-trail .confirm'));
      click(find('.close'));

      expect(changes.length).toBeGreaterThan(10); // the session really did things
      expect(board()).toEqual(emptyBoard());
      expect(closed).toBe(1);
      http.expectNone(() => true);
      http.verify();
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(open).not.toHaveBeenCalled();
      expect(send).not.toHaveBeenCalled();
    });
  });
});
