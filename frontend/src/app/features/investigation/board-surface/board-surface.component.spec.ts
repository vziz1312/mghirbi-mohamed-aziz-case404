import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PinRef, linkKey } from '../../../core/models/board.model';
import { Size, pinHead, stringPath } from '../../../core/utils/board-strings';
import { LinkView, PinView } from '../../../core/utils/board-views';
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

const link = (a: PinView, b: PinView): LinkView => ({ key: linkKey(a.ref, b.ref), a, b });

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

  let sizes: { board: Size; note: Size };
  /** The callbacks of the fake ResizeObserver, one per observer the surface made. */
  let observers: { callback: () => void; disconnected: boolean }[];

  beforeEach(() => {
    sizes = { board: BOARD, note: NOTE };
    observers = [];
    // jsdom has no layout: the wall and the notes answer with the sizes above, whoever asks and whenever
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const size = this.tagName === 'APP-BOARD-NOTE' ? sizes.note : this.classList.contains('wall') ? sizes.board : { width: 0, height: 0 };
      return rect(size)();
    });
    vi.stubGlobal(
      'ResizeObserver',
      class {
        private readonly entry: { callback: () => void; disconnected: boolean };
        constructor(callback: () => void) {
          this.entry = { callback, disconnected: false };
          observers.push(this.entry);
        }
        observe() {}
        disconnect() {
          this.entry.disconnected = true;
        }
      },
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const el = () => fixture.nativeElement as HTMLElement;
  const notes = () => Array.from(el().querySelectorAll<HTMLElement>('app-board-note'));
  const note = (index = 0) => notes()[index];
  const place = (n: HTMLElement) => ({ x: n.style.getPropertyValue('--x'), y: n.style.getPropertyValue('--y') });

  function show(pins: PinView[], links: LinkView[] = []) {
    fixture = TestBed.createComponent(BoardSurfaceComponent);
    fixture.componentRef.setInput('pins', pins);
    fixture.componentRef.setInput('links', links);
    moved = [];
    messages = [];
    fixture.componentInstance.moved.subscribe((m) => moved.push(m));
    fixture.componentInstance.message.subscribe((m) => messages.push(m));
    fixture.detectChanges();
    fixture.detectChanges();   // the sizes are measured after the first render, and the strings follow
    // pointer capture, which jsdom does not have
    notes().forEach((n) => {
      n.setPointerCapture = vi.fn();
      n.releasePointerCapture = vi.fn();
    });
  }

  const update = (pins: PinView[], links?: LinkView[]) => {
    fixture.componentRef.setInput('pins', pins);
    if (links !== undefined) {
      fixture.componentRef.setInput('links', links);
    }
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

  // ======================================================================
  // group 3: the strings, the highlight, the panel and the connect flow
  // ======================================================================

  const said3 = () => pin('statement', 31, 'Elena Vale: "I never had a key."', 80, 80);
  const head = (p: PinView) => pinHead(p, BOARD, NOTE);
  const lines = () => Array.from(el().querySelectorAll<SVGPathElement>('.strings .line'));
  const hits = () => Array.from(el().querySelectorAll<SVGPathElement>('.strings .hit'));
  const groups = () => Array.from(el().querySelectorAll<SVGGElement>('.strings .string'));
  const panel = () => el().querySelector<HTMLElement>('.panel');
  const button = (text: string) =>
    Array.from(el().querySelectorAll<HTMLButtonElement>('.panel button')).find((b) => b.textContent?.trim().startsWith(text));
  const clickNote = (n: HTMLElement) => {
    send(n, pointer('pointerdown', { x: 500, y: 300 }));
    send(n, pointer('pointerup', { x: 500, y: 300 }));
  };
  const lit = (n: HTMLElement) => n.classList.contains('lit');
  const hover = (target: Element, type: 'pointerenter' | 'pointerleave') => send(target, new MouseEvent(type));

  describe('strings', () => {
    it('draws a red string between the notes of every link, from pin head to pin head', () => {
      const a = said();
      const b = log();
      show([a, b], [link(a, b)]);

      expect(lines().length).toBe(1);
      expect(lines()[0].getAttribute('d')).toBe(stringPath(head(a), head(b)));
      expect(lines()[0].getAttribute('d')).toBe('M 180 108 Q 340 225.4 500 258');   // b (left) to a, hanging 42.4 px
    });

    it('is decoration: the layer is aria-hidden and not focusable, and lies before (under) the notes', () => {
      show([said(), log()], [link(said(), log())]);
      const svg = el().querySelector('svg.strings')!;

      expect(svg.getAttribute('aria-hidden')).toBe('true');
      expect(svg.getAttribute('focusable')).toBe('false');
      expect(svg.compareDocumentPosition(note(0)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('sizes its drawing to the wall, in pixels', () => {
      show([said()]);

      expect(el().querySelector('svg.strings')!.getAttribute('viewBox')).toBe('0 0 1000 600');
    });

    it('draws ALL the links it is given, however they were made (the List view makes links too)', () => {
      const a = said();
      const b = log();
      const c = said3();
      show([a, b, c], []);
      expect(lines().length).toBe(0);

      update([a, b, c], [link(a, b), link(b, c), link(a, c)]);

      expect(lines().length).toBe(3);
      expect(lines().map((l) => l.getAttribute('d'))).toEqual([
        stringPath(head(a), head(b)),
        stringPath(head(b), head(c)),
        stringPath(head(a), head(c)),
      ]);
    });

    it('takes a string away when its link goes (cut in the List view)', () => {
      const a = said();
      const b = log();
      show([a, b], [link(a, b)]);

      update([a, b], []);

      expect(lines().length).toBe(0);
    });

    it('skips a link whose note is not on the wall, and draws the others', () => {
      const a = said();
      const b = log();
      const gone = said3();
      show([a, b], [link(a, gone), link(a, b)]);

      expect(lines().length).toBe(1);
    });

    it('has a wide invisible path over each string to take the pointer', () => {
      const a = said();
      const b = log();
      show([a, b], [link(a, b)]);

      expect(hits().length).toBe(1);
      expect(hits()[0].getAttribute('d')).toBe(lines()[0].getAttribute('d'));
    });

    it('follows the notes: a string is drawn again when a note is moved', () => {
      const b = log();
      show([said(50, 50), b], [link(said(50, 50), b)]);
      const before = lines()[0].getAttribute('d');

      update([said(70, 20), b], [link(said(70, 20), b)]);

      expect(lines()[0].getAttribute('d')).not.toBe(before);
      expect(lines()[0].getAttribute('d')).toBe(stringPath(head(said(70, 20)), head(b)));
    });

    it('is not drawn until the wall and a note have been measured, and never gives NaN', () => {
      sizes = { board: { width: 0, height: 0 }, note: { width: 0, height: 0 } };

      show([said(), log()], [link(said(), log())]);

      expect(lines().length).toBe(0);
      expect(el().innerHTML).not.toContain('NaN');
    });

    it('is drawn again at the new size when the wall is resized (the observer fires)', () => {
      const a = said();
      const b = log();
      show([a, b], [link(a, b)]);
      expect(observers.length).toBe(1);
      const before = lines()[0].getAttribute('d');
      const bigger: Size = { width: 2000, height: 1200 };

      sizes = { board: bigger, note: NOTE };
      observers[0].callback();
      fixture.detectChanges();

      expect(lines()[0].getAttribute('d')).not.toBe(before);
      expect(lines()[0].getAttribute('d')).toBe(stringPath(pinHead(a, bigger, NOTE), pinHead(b, bigger, NOTE)));
      expect(el().querySelector('svg.strings')!.getAttribute('viewBox')).toBe('0 0 2000 1200');
    });

    it('stops observing when the wall is destroyed', () => {
      show([said()]);

      fixture.destroy();

      expect(observers[0].disconnected).toBe(true);
    });

    it('still draws, once, in a browser without ResizeObserver', () => {
      vi.stubGlobal('ResizeObserver', undefined);
      const a = said();
      const b = log();

      show([a, b], [link(a, b)]);

      expect(lines().length).toBe(1);
    });

    it('measures a note that arrives after the wall was empty', () => {
      show([], []);
      const a = said();
      const b = log();

      update([a, b], [link(a, b)]);
      fixture.detectChanges();

      expect(lines().length).toBe(1);
    });

    it('is red lines only: --stamp is used for the stroke and for nothing else here', () => {
      show([said(), log()], [link(said(), log())]);
      const css = Array.from(document.querySelectorAll('style'))
        .map((s) => s.textContent ?? '')
        .filter((c) => c.includes('.strings'))
        .join('\n');

      expect(css.match(/[a-z-]+\s*:\s*var\(--stamp\)/g)).toEqual(['stroke: var(--stamp)']);
      expect(css).toMatch(/\.lit[^{]*\.line[^{]*\{[^}]*stroke-width:\s*4/);   // a thicker line, whatever attributes Angular adds
    });
  });

  describe('strings while a note is dragged', () => {
    /** 60 notes on a grid and 100 strings: a ring of 60 and 40 chords of 7. */
    function crowded() {
      const many = Array.from({ length: 60 }, (_, i) => pin('statement', i + 1, 'Note ' + (i + 1), (i % 10) * 10, Math.floor(i / 10) * 18));
      const links = [
        ...many.map((p, i) => link(p, many[(i + 1) % 60])),
        ...many.slice(0, 40).map((p, i) => link(p, many[i + 7])),
      ];
      return { many, links };
    }

    it('only draws again the strings that touch the dragged note', () => {
      const a = said();
      const b = log();
      const c = said3();
      show([a, b, c], [link(a, b), link(b, c), link(a, c)]);
      const stats = fixture.componentInstance.stats;
      expect(stats.pathsComputed).toBe(3);   // all three, once
      const target = note(0);
      send(target, pointer('pointerdown', { x: 500, y: 300 }));

      send(target, pointer('pointermove', { x: 580, y: 350 }));
      expect(stats.pathsComputed).toBe(3 + 2);   // a-b and a-c, not b-c
      send(target, pointer('pointermove', { x: 600, y: 360 }));
      expect(stats.pathsComputed).toBe(3 + 2 + 2);
    });

    it('moves those strings with the note, and leaves the others as they were', () => {
      const a = said();
      const b = log();
      const c = said3();
      show([a, b, c], [link(a, b), link(b, c), link(a, c)]);
      const before = lines().map((l) => l.getAttribute('d'));
      const target = note(0);
      send(target, pointer('pointerdown', { x: 500, y: 300 }));

      send(target, pointer('pointermove', { x: 580, y: 350 }));   // a goes to 60, 60

      const during = lines().map((l) => l.getAttribute('d'));
      const live = pinHead({ x: 60, y: 60 }, BOARD, NOTE);
      expect(during[0]).toBe(stringPath(live, head(b)));
      expect(during[2]).toBe(stringPath(live, head(c)));
      expect(during[1]).toBe(before[1]);   // b-c
      expect(during[0]).not.toBe(before[0]);
    });

    it('puts the strings back when the drag is given up, without drawing them again', () => {
      const a = said();
      const b = log();
      show([a, b], [link(a, b)]);
      const before = lines()[0].getAttribute('d');
      const target = note(0);
      send(target, pointer('pointerdown', { x: 500, y: 300 }));
      send(target, pointer('pointermove', { x: 580, y: 350 }));
      const drawn = fixture.componentInstance.stats.pathsComputed;

      press(target, 'Escape');

      expect(lines()[0].getAttribute('d')).toBe(before);
      expect(fixture.componentInstance.stats.pathsComputed).toBe(drawn);   // the saved path was kept, not rebuilt
    });

    it('with 60 notes and 100 strings, a drag draws again only the 3 strings of the dragged note', () => {
      const { many, links } = crowded();
      show(many, links);
      const stats = fixture.componentInstance.stats;
      expect(lines().length).toBe(100);
      expect(stats.pathsComputed).toBe(100);
      const target = note(0);   // tied to notes 2, 60 and 8
      send(target, pointer('pointerdown', { x: 500, y: 300 }));

      for (let i = 1; i <= 20; i++) {
        send(target, pointer('pointermove', { x: 500 + i * 5, y: 300 + i * 2 }));
      }

      expect(stats.pathsComputed).toBe(100 + 20 * 3);   // 20 moves of the pointer, 3 strings each, never 100
      expect(moved).toEqual([]);   // and nothing was saved on the way
    });
  });

  describe('highlight', () => {
    const three = () => {
      const a = said();
      const b = log();
      const c = said3();
      return { a, b, c, links: [link(a, b)] };
    };

    it('hovering a string thickens it and lights both its notes, with the word "Linked" on them', () => {
      const { a, b, c, links } = three();
      show([a, b, c], links);

      hover(hits()[0], 'pointerenter');

      expect(groups()[0].classList.contains('lit')).toBe(true);
      expect([lit(note(0)), lit(note(1)), lit(note(2))]).toEqual([true, true, false]);
      expect(note(0).textContent).toContain('Linked');
      expect(note(2).textContent).not.toContain('Linked');

      hover(hits()[0], 'pointerleave');

      expect(groups()[0].classList.contains('lit')).toBe(false);
      expect(notes().some(lit)).toBe(false);
    });

    it('hovering a note lights its strings and the notes at their other ends', () => {
      const { a, b, c, links } = three();
      show([a, b, c], links);

      hover(note(1), 'pointerenter');

      expect(groups()[0].classList.contains('lit')).toBe(true);
      expect([lit(note(0)), lit(note(1)), lit(note(2))]).toEqual([true, true, false]);

      hover(note(1), 'pointerleave');
      expect(notes().some(lit)).toBe(false);
    });

    it('focusing a note does the same, and leaving it stops', () => {
      const { a, b, c, links } = three();
      show([a, b, c], links);

      send(note(0), new FocusEvent('focus'));
      expect(groups()[0].classList.contains('lit')).toBe(true);
      expect(lit(note(1))).toBe(true);

      send(note(0), new FocusEvent('blur'));
      expect(groups()[0].classList.contains('lit')).toBe(false);
    });

    it('a note with no string lights nothing', () => {
      const { a, b, c, links } = three();
      show([a, b, c], links);

      hover(note(2), 'pointerenter');

      expect(groups()[0].classList.contains('lit')).toBe(false);
      expect(notes().some(lit)).toBe(false);
    });

    it('the hovered note wins over the focused one, and the focus comes back when the pointer leaves', () => {
      const a = said();
      const b = log();
      const c = said3();
      show([a, b, c], [link(a, b), link(b, c)]);
      send(note(0), new FocusEvent('focus'));   // a-b

      hover(note(2), 'pointerenter');           // b-c
      expect([groups()[0], groups()[1]].map((g) => g.classList.contains('lit'))).toEqual([false, true]);

      hover(note(2), 'pointerleave');
      expect([groups()[0], groups()[1]].map((g) => g.classList.contains('lit'))).toEqual([true, false]);
    });

    it('a note that is unpinned while hovered leaves nothing lit behind', () => {
      const { a, b, c, links } = three();
      show([a, b, c], links);
      hover(note(0), 'pointerenter');

      update([b, c], []);

      expect(notes().some(lit)).toBe(false);
    });
  });

  describe('the panel', () => {
    it('is not there until a note or a string is selected', () => {
      show([said(), log()]);

      expect(panel()).toBeNull();
    });

    it('a click on a note selects it and shows "Selected: …" with Connect to… and Unpin', () => {
      show([said(), log()]);

      clickNote(note(0));

      expect(panel()!.querySelector('.selected-line')!.textContent).toBe('Selected: Elena Vale: "I left at 21:30."');
      expect(button('Connect to…')).toBeDefined();
      expect(button('Unpin')!.textContent).toContain('Unpin');
      expect(note(0).getAttribute('aria-pressed')).toBe('true');
    });

    it('a click leaves the focus where it was', () => {
      show([said(), log()]);
      note(1).focus();

      clickNote(note(0));

      expect(document.activeElement).toBe(note(1));
    });

    it('Enter selects AND moves the focus to Connect to…, so the actions are one key away', () => {
      show([said(), log()]);

      press(note(0), 'Enter');

      expect(document.activeElement).toBe(button('Connect to…'));
    });

    it('Enter on a selected note unselects it and does not move the focus', () => {
      show([said(), log()]);
      press(note(0), 'Enter');
      note(0).focus();

      press(note(0), 'Enter');

      expect(panel()).toBeNull();
      expect(document.activeElement).toBe(note(0));
    });

    it('Connect to… cannot be used with one note: there is nothing to connect it to', () => {
      show([said()]);

      clickNote(note(0));

      expect(button('Connect to…')!.disabled).toBe(true);
    });

    it('lists the strings of the selected note only, each with a button named "Cut string to …"', () => {
      const a = said();
      const b = log();
      const c = said3();
      show([a, b, c], [link(a, b), link(c, a), link(b, c)]);

      clickNote(note(0));

      const rows = Array.from(panel()!.querySelectorAll('.tied li'));
      expect(rows.map((r) => r.querySelector('.tied-to')!.textContent)).toEqual([
        'Tied to E01 · Studio door log',
        'Tied to Elena Vale: "I never had a key."',   // the link was made from c to a: the other end is c
      ]);
      expect(rows.map((r) => r.querySelector('button')!.textContent?.trim())).toEqual([
        'Cut string to E01 · Studio door log',
        'Cut string to Elena Vale: "I never had a key."',
      ]);
    });

    it('shows no list of strings for a note without any', () => {
      show([said(), log()]);

      clickNote(note(0));

      expect(panel()!.querySelector('.tied')).toBeNull();
    });

    it('Cut string to … reports the cut and puts the focus back on the note', () => {
      const a = said();
      const b = log();
      show([a, b], [link(a, b)]);
      const cuts: { a: PinRef; b: PinRef }[] = [];
      fixture.componentInstance.disconnected.subscribe((c) => cuts.push(c));
      clickNote(note(0));

      button('Cut string to')!.click();
      fixture.detectChanges();

      expect(cuts).toEqual([{ a: a.ref, b: b.ref }]);
      expect(document.activeElement).toBe(note(0));
    });

    it('the panel follows the links: a string that goes away leaves the list', () => {
      const a = said();
      const b = log();
      show([a, b], [link(a, b)]);
      clickNote(note(0));

      update([a, b], []);

      expect(panel()!.querySelector('.tied')).toBeNull();
    });

    it('Unpin reports the note and sends the focus to the wall', () => {
      const a = said();
      show([a, log()]);
      const unpinned: PinRef[] = [];
      fixture.componentInstance.unpinned.subscribe((r) => unpinned.push(r));
      clickNote(note(0));

      button('Unpin')!.click();
      update([log()]);   // the page unpinned it
      fixture.detectChanges();

      expect(unpinned).toEqual([a.ref]);
      expect(panel()).toBeNull();
      expect(document.activeElement).toBe(el().querySelector('.viewport'));
    });

    it('Escape in the panel unselects and gives the focus back to the note', () => {
      show([said(), log()]);
      press(note(0), 'Enter');

      press(button('Unpin')!, 'Escape');
      fixture.detectChanges();

      expect(panel()).toBeNull();
      expect(note(0).getAttribute('aria-pressed')).toBe('false');
      expect(document.activeElement).toBe(note(0));
    });

    describe('a clicked string', () => {
      it('is selected by a click: the panel names its two notes and offers Cut', () => {
        const a = said();
        const b = log();
        show([a, b], [link(a, b)]);

        send(hits()[0], new MouseEvent('click'));

        expect(panel()!.querySelector('.selected-line')!.textContent).toBe('String: Elena Vale: "I left at 21:30." to E01 · Studio door log');
        expect(button('Cut string')).toBeDefined();
        expect(groups()[0].classList.contains('lit')).toBe(true);
      });

      it('Cut reports it and sends the focus to the wall', () => {
        const a = said();
        const b = log();
        show([a, b], [link(a, b)]);
        const cuts: { a: PinRef; b: PinRef }[] = [];
        fixture.componentInstance.disconnected.subscribe((c) => cuts.push(c));
        send(hits()[0], new MouseEvent('click'));

        button('Cut string')!.click();
        update([a, b], []);
        fixture.detectChanges();

        expect(cuts).toEqual([{ a: a.ref, b: b.ref }]);
        expect(panel()).toBeNull();
        expect(document.activeElement).toBe(el().querySelector('.viewport'));
      });

      it('replaces a selected note, and is replaced by the next selected note', () => {
        const a = said();
        const b = log();
        show([a, b], [link(a, b)]);
        clickNote(note(0));

        send(hits()[0], new MouseEvent('click'));
        expect(note(0).getAttribute('aria-pressed')).toBe('false');
        expect(panel()!.getAttribute('aria-label')).toBe('Selected string');

        clickNote(note(1));
        expect(panel()!.getAttribute('aria-label')).toBe('Selected note');
        expect(groups()[0].classList.contains('lit')).toBe(false);
      });

      it('Escape lets go of it', () => {
        const a = said();
        const b = log();
        show([a, b], [link(a, b)]);
        send(hits()[0], new MouseEvent('click'));

        press(button('Cut string')!, 'Escape');

        expect(panel()).toBeNull();
      });

      it('is forgotten when its link is cut elsewhere (the List view)', () => {
        const a = said();
        const b = log();
        show([a, b], [link(a, b)]);
        send(hits()[0], new MouseEvent('click'));

        update([a, b], []);

        expect(panel()).toBeNull();
      });
    });
  });

  describe('the connect flow', () => {
    let asked: { from: PinRef; to: PinRef }[];

    function start(pins: PinView[] = [said(), log(), said3()], links: LinkView[] = []) {
      show(pins, links);
      asked = [];
      fixture.componentInstance.connectRequested.subscribe((r) => asked.push(r));
      clickNote(note(0));
    }

    const connect = () => {
      button('Connect to…')!.click();
      fixture.detectChanges();
    };

    it('Connect to… says what to do next, in the live region and in the panel', () => {
      start();

      connect();

      expect(messages).toEqual(['Choose the second note, Escape to cancel.']);
      expect(panel()!.querySelector('.prompt')!.textContent).toContain('Choose the second note, Escape to cancel.');
      expect(button('Connect to…')!.getAttribute('aria-pressed')).toBe('true');
    });

    it('puts the focus on the first note, so Tab goes on to the second', () => {
      start();

      connect();

      expect(document.activeElement).toBe(note(0));
    });

    it('Enter on another note ties the string between the two, and the mode ends', () => {
      start();
      connect();

      press(note(1), 'Enter');

      expect(asked).toEqual([{ from: said().ref, to: log().ref }]);
      expect(panel()!.querySelector('.prompt')).toBeNull();
      expect(note(0).getAttribute('aria-pressed')).toBe('true');    // the first note stays selected
      expect(note(1).getAttribute('aria-pressed')).toBe('false');   // and the second does not get selected
    });

    it('so does a click, and Space', () => {
      start();
      connect();
      clickNote(note(1));
      connect();
      press(note(2), ' ');

      expect(asked).toEqual([
        { from: said().ref, to: log().ref },
        { from: said().ref, to: said3().ref },
      ]);
    });

    it('the first note again is refused with a sentence, and the choice goes on', () => {
      start();
      connect();

      press(note(0), 'Enter');
      expect(messages).toEqual(['Choose the second note, Escape to cancel.', 'Choose two different pins.']);
      expect(asked).toEqual([]);
      expect(panel()!.querySelector('.prompt')).not.toBeNull();

      press(note(2), 'Enter');
      expect(asked).toEqual([{ from: said().ref, to: said3().ref }]);
    });

    it('Escape gives up: the connection is cancelled, the note stays selected, and a second Escape unselects', () => {
      start();
      connect();

      press(note(1), 'Escape');
      expect(messages[1]).toBe('Connection cancelled.');
      expect(panel()!.querySelector('.prompt')).toBeNull();
      expect(note(0).getAttribute('aria-pressed')).toBe('true');
      expect(asked).toEqual([]);

      press(note(1), 'Escape');
      expect(panel()).toBeNull();
    });

    it('Escape in the panel gives up too, and keeps the note selected', () => {
      start();
      connect();

      press(button('Unpin')!, 'Escape');
      fixture.detectChanges();

      expect(messages[1]).toBe('Connection cancelled.');
      expect(panel()).not.toBeNull();
      expect(document.activeElement).toBe(note(0));
    });

    it('Connect to… pressed again gives up', () => {
      start();
      connect();

      connect();

      expect(messages).toEqual(['Choose the second note, Escape to cancel.', 'Connection cancelled.']);
      expect(button('Connect to…')!.getAttribute('aria-pressed')).toBe('false');
    });

    it('the first note unpinned in the middle of it ends the choice, and nothing is tied later', () => {
      start();
      connect();

      update([log(), said3()]);
      press(note(0), 'Enter');

      expect(asked).toEqual([]);
      expect(note(0).getAttribute('aria-pressed')).toBe('true');   // an ordinary selection again
    });

    it('moving another note while choosing does not tie anything', () => {
      start();
      connect();
      const target = note(1);

      send(target, pointer('pointerdown', { x: 500, y: 300 }));
      send(target, pointer('pointermove', { x: 580, y: 350 }));
      send(target, pointer('pointerup', { x: 580, y: 350 }));

      expect(moved.length).toBe(1);
      expect(asked).toEqual([]);
    });

    it('the string made by the page appears at once, because links come back as an input', () => {
      const a = said();
      const b = log();
      start([a, b]);
      connect();
      press(note(1), 'Enter');
      expect(lines().length).toBe(0);

      update([a, b], [link(a, b)]);

      expect(lines().length).toBe(1);
      expect(panel()!.querySelector('.tied-to')!.textContent).toBe('Tied to E01 · Studio door log');
    });
  });
});
