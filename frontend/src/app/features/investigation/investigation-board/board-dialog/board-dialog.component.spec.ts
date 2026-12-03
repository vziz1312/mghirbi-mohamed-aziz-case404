import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Evidence } from '../../../../core/models/evidence.model';
import { Suspect } from '../../../../core/models/suspect.model';
import { BOARD_WIDTH, BoardState, CARD_SIZES, add, emptyBoard } from '../board-state';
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
});
