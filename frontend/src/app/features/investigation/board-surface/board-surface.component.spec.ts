import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PinRef } from '../../../core/models/board.model';
import { PinView } from '../../../core/utils/board-views';
import { BoardSurfaceComponent } from './board-surface.component';

const pin = (kind: 'statement' | 'evidence', id: number, label: string, x: number, y: number, note = ''): PinView => ({
  key: `${kind}:${id}`,
  ref: { kind, id },
  kindLabel: kind === 'statement' ? 'Statement' : 'Evidence',
  label,
  note,
  x,
  y,
});

const said = (x = 50, y = 50) => pin('statement', 30, 'Elena Vale: "I left at 21:30."', x, y);
const log = (x = 10, y = 20) => pin('evidence', 10, 'E01 · Studio door log', x, y);

type Moved = { ref: PinRef; x: number; y: number };

/**
 * jsdom has no layout, so the sizes are given by hand: a board of 1000 x 600 px and notes of 200 x 100 px.
 * A note can then travel 800 px across and 500 px down, so 80 px across is 10 percent and 50 px down is 10 percent.
 */
const BOARD = { width: 1000, height: 600 };
const NOTE = { width: 200, height: 100 };
const rect = (size: { width: number; height: number }) => () => ({ ...size, x: 0, y: 0, top: 0, left: 0, right: size.width, bottom: size.height, toJSON: () => ({}) }) as DOMRect;

/** A pointer event. A MouseEvent carries the coordinates; the pointer fields jsdom may lack are added by hand. */
function pointer(type: string, init: { pointerId?: number; x?: number; y?: number; button?: number; pointerType?: string; isPrimary?: boolean } = {}) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: init.x ?? 0, clientY: init.y ?? 0, button: init.button ?? 0 });
  Object.defineProperty(event, 'pointerId', { value: init.pointerId ?? 1 });
  Object.defineProperty(event, 'pointerType', { value: init.pointerType ?? 'mouse' });
  Object.defineProperty(event, 'isPrimary', { value: init.isPrimary ?? true });
  return event;
}

describe('BoardSurfaceComponent', () => {
  let fixture: ComponentFixture<BoardSurfaceComponent>;
  let moved: Moved[];
  let messages: string[];

  const el = () => fixture.nativeElement as HTMLElement;
  const notes = () => Array.from(el().querySelectorAll<HTMLElement>('app-board-note'));
  const note = (index = 0) => notes()[index];
  const place = (n: HTMLElement) => ({ x: n.style.getPropertyValue('--x'), y: n.style.getPropertyValue('--y') });

  function show(pins: PinView[]) {
    fixture = TestBed.createComponent(BoardSurfaceComponent);
    fixture.componentRef.setInput('pins', pins);
    moved = [];
    messages = [];
    fixture.componentInstance.moved.subscribe((m) => moved.push(m));
    fixture.componentInstance.message.subscribe((m) => messages.push(m));
    fixture.detectChanges();
    // sizes and pointer capture, which jsdom does not have
    el().querySelector<HTMLElement>('.wall')!.getBoundingClientRect = rect(BOARD);
    notes().forEach((n) => {
      n.getBoundingClientRect = rect(NOTE);
      n.setPointerCapture = vi.fn();
      n.releasePointerCapture = vi.fn();
    });
  }

  const update = (pins: PinView[]) => {
    fixture.componentRef.setInput('pins', pins);
    fixture.detectChanges();
  };

  const press = (target: Element, key: string, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    fixture.detectChanges();
    return event;
  };

  const send = (target: Element, event: Event) => {
    target.dispatchEvent(event);
    fixture.detectChanges();
  };

  // ---------- structure ----------

  describe('the wall', () => {
    it('is a labelled, focusable region that tells the player to scroll sideways', () => {
      show([said()]);

      const region = el().querySelector('[role="region"]')!;
      expect(region.getAttribute('aria-label')).toBe('Case board wall');
      expect(region.getAttribute('tabindex')).toBe('0');
      expect(el().querySelector('.hint')?.textContent).toContain('Scroll sideways');
      expect(region.getAttribute('aria-describedby')).toBe(el().querySelector('.hint')!.id);
    });

    it('draws one note per pin, each a tab stop that points to the hint', () => {
      show([said(), log()]);

      expect(notes().length).toBe(2);
      for (const n of notes()) {
        expect(n.getAttribute('tabindex')).toBe('0');
        expect(n.getAttribute('aria-describedby')).toBe(el().querySelector('.hint')!.id);
      }
    });

    it('puts each note at its saved place', () => {
      show([said(50, 40), log(10, 20)]);

      expect(place(note(0))).toEqual({ x: '50', y: '40' });
      expect(place(note(1))).toEqual({ x: '10', y: '20' });
    });

    it('moves a note when its saved place changes, and keeps the others', () => {
      show([said(50, 40), log(10, 20)]);

      update([said(70, 15), log(10, 20)]);

      expect(place(note(0))).toEqual({ x: '70', y: '15' });
      expect(place(note(1))).toEqual({ x: '10', y: '20' });
    });

    it('draws the words as text: markup in a pin stays text', () => {
      const markup = '<img src=x onerror=alert(1)>';
      show([{ ...said(), label: markup, note: markup }]);

      expect(el().querySelector('img')).toBeNull();
      expect(note().textContent).toContain(markup);
    });

    it('draws an empty wall when nothing is pinned', () => {
      show([]);

      expect(notes().length).toBe(0);
      expect(el().querySelector('.wall')).not.toBeNull();
    });

    it('is at least 44rem wide and 3:2, and only the notes stop touch scrolling', () => {
      show([said()]);
      const css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '');
      const surface = css.find((c) => c.includes('.viewport'))!;
      const withTouchAction = css.filter((c) => c.includes('touch-action'));

      expect(surface).toMatch(/min-width:\s*44rem/);
      expect(surface).toMatch(/aspect-ratio:\s*3\s*\/\s*2/);
      expect(surface).not.toContain('touch-action');   // the empty board still scrolls under a finger
      // one style sheet has it, and it is the one of the note
      expect(withTouchAction).toHaveLength(1);
      expect(withTouchAction[0]).toMatch(/touch-action:\s*none/);
      expect(withTouchAction[0]).toContain('--note-w');
    });
  });

  // ---------- keyboard ----------

  describe('keyboard', () => {
    it.each([
      ['ArrowRight', { x: 52, y: 50 }],
      ['ArrowLeft', { x: 48, y: 50 }],
      ['ArrowDown', { x: 50, y: 52 }],
      ['ArrowUp', { x: 50, y: 48 }],
    ])('%s moves the note 2 percent and says so', (key, expected) => {
      show([said(50, 50)]);

      press(note(), key);

      expect(moved).toEqual([{ ref: { kind: 'statement', id: 30 }, ...expected }]);
      expect(messages).toEqual([`Moved Elena Vale: "I left at 21:30." to ${expected.x}% across, ${expected.y}% down.`]);
    });

    it.each([
      ['ArrowRight', { x: 60, y: 50 }],
      ['ArrowLeft', { x: 40, y: 50 }],
      ['ArrowDown', { x: 50, y: 60 }],
      ['ArrowUp', { x: 50, y: 40 }],
    ])('Shift+%s moves it 10 percent', (key, expected) => {
      show([said(50, 50)]);

      press(note(), key, { shiftKey: true });

      expect(moved).toEqual([{ ref: { kind: 'statement', id: 30 }, ...expected }]);
    });

    it('moves the note it was pressed on, not another', () => {
      show([said(50, 50), log(10, 20)]);

      press(note(1), 'ArrowRight');

      expect(moved).toEqual([{ ref: { kind: 'evidence', id: 10 }, x: 12, y: 20 }]);
    });

    it('a step that would go past the edge stops at the edge, and is still a move', () => {
      show([said(95, 3)]);

      press(note(), 'ArrowRight', { shiftKey: true });
      expect(moved[0]).toMatchObject({ x: 100, y: 3 });

      press(note(), 'ArrowUp', { shiftKey: true });
      expect(moved[1]).toMatchObject({ x: 95, y: 0 });   // the input still says 95: the page has not answered
    });

    it.each([
      ['left', 'ArrowLeft', 0, 50],
      ['right', 'ArrowRight', 100, 50],
      ['top', 'ArrowUp', 50, 0],
      ['bottom', 'ArrowDown', 50, 100],
    ])('a note already at the %s edge says so and does not move', (edge, key, x, y) => {
      show([said(x, y)]);

      press(note(), key);

      expect(moved).toEqual([]);
      expect(messages).toEqual([`At the ${edge} edge of the board.`]);
    });

    it('a corner blocks both axes, one edge at a time', () => {
      show([said(0, 0)]);

      press(note(), 'ArrowLeft');
      press(note(), 'ArrowUp');

      expect(messages).toEqual(['At the left edge of the board.', 'At the top edge of the board.']);
      expect(moved).toEqual([]);
    });

    it('does nothing when the key is pressed in something inside the note, or with Alt, Ctrl or Meta', () => {
      show([said(50, 50)]);

      press(note().querySelector('.text')!, 'ArrowRight');
      press(note(), 'ArrowRight', { altKey: true });
      press(note(), 'ArrowRight', { ctrlKey: true });
      press(note(), 'ArrowRight', { metaKey: true });

      expect(moved).toEqual([]);
      expect(messages).toEqual([]);
    });

    it('does not save anything by itself: it only reports the move', () => {
      show([said(50, 50)]);

      press(note(), 'ArrowRight');

      expect(place(note())).toEqual({ x: '50', y: '50' });   // the page saves and answers with the new place
    });
  });

  // ---------- selecting ----------

  describe('selecting', () => {
    it('Enter and Space select a note and unselect it', () => {
      show([said()]);
      expect(note().getAttribute('aria-pressed')).toBe('false');

      press(note(), 'Enter');
      expect(note().getAttribute('aria-pressed')).toBe('true');
      expect(note().textContent).toContain('Selected');

      press(note(), ' ');
      expect(note().getAttribute('aria-pressed')).toBe('false');
    });

    it('only one note is selected at a time', () => {
      show([said(), log()]);

      press(note(0), 'Enter');
      press(note(1), 'Enter');

      expect(note(0).getAttribute('aria-pressed')).toBe('false');
      expect(note(1).getAttribute('aria-pressed')).toBe('true');
    });

    it('Escape unselects', () => {
      show([said()]);
      press(note(), 'Enter');

      press(note(), 'Escape');

      expect(note().getAttribute('aria-pressed')).toBe('false');
    });

    it('selecting says nothing in the live region: the button state is read by the screen reader itself', () => {
      show([said()]);

      press(note(), 'Enter');

      expect(messages).toEqual([]);
    });

    it('a note that is unpinned loses its selection, and is not selected when it is pinned again', () => {
      show([said(), log()]);
      press(note(0), 'Enter');

      update([log()]);
      update([said(), log()]);

      expect(notes().every((n) => n.getAttribute('aria-pressed') === 'false')).toBe(true);
    });
  });

  // ---------- dragging ----------

  describe('dragging', () => {
    /** Presses on the first note (at its centre, 500, 300) and returns it. */
    function grab(options: Parameters<typeof pointer>[1] = {}) {
      const target = note();
      send(target, pointer('pointerdown', { x: 500, y: 300, ...options }));
      return target;
    }

    it('follows the pointer, in percent of the free travel, without saving anything on the way', () => {
      show([said(50, 50)]);
      const target = grab();

      send(target, pointer('pointermove', { x: 580, y: 350 }));   // 80 px across of 800, 50 px down of 500

      expect(place(target)).toEqual({ x: '60', y: '60' });
      expect(target.classList.contains('dragging')).toBe(true);
      expect(moved).toEqual([]);
      expect(messages).toEqual([]);
    });

    it('saves ONCE, when the pointer is released, and says where the note went', () => {
      show([said(50, 50)]);
      const target = grab();

      send(target, pointer('pointermove', { x: 540, y: 320 }));
      send(target, pointer('pointermove', { x: 580, y: 350 }));
      send(target, pointer('pointerup', { x: 580, y: 350 }));
      send(target, pointer('pointermove', { x: 700, y: 500 }));   // after the drop nothing follows

      expect(moved).toEqual([{ ref: { kind: 'statement', id: 30 }, x: 60, y: 60 }]);
      expect(messages).toEqual(['Moved Elena Vale: "I left at 21:30." to 60% across, 60% down.']);
      expect(target.classList.contains('dragging')).toBe(false);
    });

    it('keeps the note inside the board whatever the pointer does', () => {
      show([said(50, 50)]);
      const target = grab();

      send(target, pointer('pointermove', { x: 99999, y: 99999 }));
      expect(place(target)).toEqual({ x: '100', y: '100' });

      send(target, pointer('pointermove', { x: -99999, y: -99999 }));
      expect(place(target)).toEqual({ x: '0', y: '0' });

      send(target, pointer('pointerup', { x: -99999, y: -99999 }));
      expect(moved).toEqual([{ ref: { kind: 'statement', id: 30 }, x: 0, y: 0 }]);
    });

    it('captures the pointer so the drag goes on outside the note, and lets go at the end', () => {
      show([said()]);
      const target = grab({ pointerId: 7 });

      expect(target.setPointerCapture).toHaveBeenCalledWith(7);

      send(target, pointer('pointerup', { pointerId: 7, x: 500, y: 300 }));
      expect(target.releasePointerCapture).toHaveBeenCalledWith(7);
    });

    it('still works in a browser that refuses the capture', () => {
      show([said(50, 50)]);
      const target = note();
      target.setPointerCapture = vi.fn(() => {
        throw new DOMException('gone', 'NotFoundError');
      });

      send(target, pointer('pointerdown', { x: 500, y: 300 }));
      send(target, pointer('pointermove', { x: 580, y: 300 }));
      send(target, pointer('pointerup', { x: 580, y: 300 }));

      expect(moved).toEqual([{ ref: { kind: 'statement', id: 30 }, x: 60, y: 50 }]);
    });

    describe('the 4 px click threshold', () => {
      it('a press that moves 3 px is a click: it selects the note and moves nothing', () => {
        show([said(50, 50)]);
        const target = grab();

        send(target, pointer('pointermove', { x: 503, y: 300 }));
        send(target, pointer('pointerup', { x: 503, y: 300 }));

        expect(moved).toEqual([]);
        expect(place(target)).toEqual({ x: '50', y: '50' });
        expect(target.getAttribute('aria-pressed')).toBe('true');
      });

      it('a click on a selected note unselects it', () => {
        show([said()]);
        press(note(), 'Enter');
        const target = grab();

        send(target, pointer('pointerup', { x: 500, y: 300 }));

        expect(target.getAttribute('aria-pressed')).toBe('false');
      });

      it('4 px is already a drag', () => {
        show([said(50, 50)]);
        const target = grab();

        send(target, pointer('pointermove', { x: 504, y: 300 }));
        send(target, pointer('pointerup', { x: 504, y: 300 }));

        expect(moved).toEqual([{ ref: { kind: 'statement', id: 30 }, x: 50.5, y: 50 }]);
        expect(target.getAttribute('aria-pressed')).toBe('false');   // a drag does not select
      });

      it('the distance counts in both directions together', () => {
        show([said(50, 50)]);
        const target = grab();

        send(target, pointer('pointermove', { x: 503, y: 303 }));   // 4.24 px on the diagonal

        expect(target.classList.contains('dragging')).toBe(true);
      });

      it('once it is a drag, coming back to the start does not turn it into a click', () => {
        show([said(50, 50)]);
        const target = grab();

        send(target, pointer('pointermove', { x: 600, y: 300 }));
        send(target, pointer('pointermove', { x: 500, y: 300 }));
        send(target, pointer('pointerup', { x: 500, y: 300 }));

        expect(moved).toEqual([]);   // it ended where it began: nothing to save
        expect(target.getAttribute('aria-pressed')).toBe('false');
      });
    });

    describe('giving the note back', () => {
      it('pointercancel puts the note back and saves nothing', () => {
        show([said(50, 50)]);
        const target = grab();
        send(target, pointer('pointermove', { x: 580, y: 350 }));

        send(target, pointer('pointercancel'));

        expect(place(target)).toEqual({ x: '50', y: '50' });
        expect(target.classList.contains('dragging')).toBe(false);
        send(target, pointer('pointerup', { x: 580, y: 350 }));
        expect(moved).toEqual([]);
        expect(messages).toEqual([]);
      });

      it('a capture that is lost in the middle of a drag puts the note back too', () => {
        show([said(50, 50)]);
        const target = grab();
        send(target, pointer('pointermove', { x: 580, y: 350 }));

        send(target, pointer('lostpointercapture'));

        expect(place(target)).toEqual({ x: '50', y: '50' });
        expect(moved).toEqual([]);
      });

      it('Escape puts the note back where it was and saves nothing', () => {
        show([said(50, 50)]);
        const target = grab();
        send(target, pointer('pointermove', { x: 580, y: 350 }));
        expect(place(target)).toEqual({ x: '60', y: '60' });

        press(target, 'Escape');

        expect(place(target)).toEqual({ x: '50', y: '50' });
        expect(target.classList.contains('dragging')).toBe(false);
        expect(target.releasePointerCapture).toHaveBeenCalled();
      });

      it('after Escape the release of the button saves nothing, and the note no longer follows the pointer', () => {
        show([said(50, 50)]);
        const target = grab();
        send(target, pointer('pointermove', { x: 580, y: 350 }));
        press(target, 'Escape');

        send(target, pointer('pointermove', { x: 700, y: 500 }));
        send(target, pointer('pointerup', { x: 700, y: 500 }));

        expect(place(target)).toEqual({ x: '50', y: '50' });
        expect(moved).toEqual([]);
        expect(messages).toEqual([]);
        expect(target.getAttribute('aria-pressed')).toBe('false');   // and it is not taken for a click
      });

      it('Escape while dragging does not also unselect another note', () => {
        show([said(50, 50), log()]);
        press(note(1), 'Enter');
        const target = grab();
        send(target, pointer('pointermove', { x: 580, y: 350 }));

        press(target, 'Escape');

        expect(note(1).getAttribute('aria-pressed')).toBe('true');
      });

      it('a note unpinned elsewhere in the middle of its drag ends the drag', () => {
        show([said(50, 50), log()]);
        const target = grab();
        send(target, pointer('pointermove', { x: 580, y: 350 }));

        update([log()]);
        send(target, pointer('pointerup', { x: 580, y: 350 }));

        expect(moved).toEqual([]);
      });
    });

    describe('which pointers count', () => {
      it('only the main mouse button drags', () => {
        show([said(50, 50)]);
        const target = grab({ button: 2 });

        send(target, pointer('pointermove', { x: 580, y: 350 }));
        send(target, pointer('pointerup', { x: 580, y: 350 }));

        expect(target.setPointerCapture).not.toHaveBeenCalled();
        expect(moved).toEqual([]);
      });

      it('a finger and a pen drag the same way', () => {
        for (const pointerType of ['touch', 'pen']) {
          show([said(50, 50)]);
          const target = grab({ pointerType });

          send(target, pointer('pointermove', { pointerType, x: 580, y: 350 }));
          send(target, pointer('pointerup', { pointerType, x: 580, y: 350 }));

          expect(moved).toEqual([{ ref: { kind: 'statement', id: 30 }, x: 60, y: 60 }]);
        }
      });

      it('a second finger does not start a second drag', () => {
        show([said(50, 50), log(10, 20)]);
        const first = grab({ pointerId: 1, pointerType: 'touch' });
        send(first, pointer('pointermove', { pointerId: 1, pointerType: 'touch', x: 580, y: 300 }));

        send(note(1), pointer('pointerdown', { pointerId: 2, pointerType: 'touch', isPrimary: false, x: 100, y: 100 }));
        send(note(1), pointer('pointermove', { pointerId: 2, pointerType: 'touch', isPrimary: false, x: 300, y: 300 }));
        send(note(1), pointer('pointerup', { pointerId: 2, pointerType: 'touch', isPrimary: false, x: 300, y: 300 }));

        expect(place(note(1))).toEqual({ x: '10', y: '20' });
        expect(moved).toEqual([]);
      });

      it('moves and releases of another pointer do not touch the drag', () => {
        show([said(50, 50)]);
        const target = grab({ pointerId: 1 });

        send(target, pointer('pointermove', { pointerId: 9, x: 900, y: 500 }));
        expect(place(target)).toEqual({ x: '50', y: '50' });

        send(target, pointer('pointerup', { pointerId: 9, x: 900, y: 500 }));
        send(target, pointer('pointercancel', { pointerId: 9 }));
        send(target, pointer('pointermove', { pointerId: 1, x: 580, y: 300 }));
        expect(place(target)).toEqual({ x: '60', y: '50' });
      });
    });

    describe('while a note is held', () => {
      it('the arrow keys wait', () => {
        show([said(50, 50)]);
        const target = grab();
        send(target, pointer('pointermove', { x: 580, y: 350 }));

        press(target, 'ArrowRight');

        expect(moved).toEqual([]);
        expect(messages).toEqual([]);
      });

      it('a note with no room to travel on one axis only moves along the other', () => {
        show([said(50, 50)]);
        note().getBoundingClientRect = rect({ width: 1000, height: 100 });   // as wide as the board
        const target = grab();

        send(target, pointer('pointermove', { x: 580, y: 350 }));

        expect(place(target)).toEqual({ x: '50', y: '60' });
      });

      it('a drag that ends where it began saves nothing and says nothing', () => {
        show([said(50, 50)]);
        const target = grab();

        send(target, pointer('pointermove', { x: 600, y: 300 }));
        send(target, pointer('pointermove', { x: 500, y: 300 }));
        send(target, pointer('pointerup', { x: 500, y: 300 }));

        expect(moved).toEqual([]);
        expect(messages).toEqual([]);
      });
    });
  });
});
