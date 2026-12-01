import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PinView } from '../../../core/utils/board-views';
import { BoardNoteComponent, Nudge } from './board-note.component';

const statement = (note = ''): PinView => ({
  key: 'statement:30', ref: { kind: 'statement', id: 30 }, kindLabel: 'Statement',
  label: 'Elena Vale: "I left at 21:30."', note, x: 12, y: 80,
});
const exhibit: PinView = {
  key: 'evidence:10', ref: { kind: 'evidence', id: 10 }, kindLabel: 'Evidence',
  label: 'E01 · Studio door log', note: '', x: 0, y: 0,
};

describe('BoardNoteComponent', () => {
  let fixture: ComponentFixture<BoardNoteComponent>;
  const host = () => fixture.nativeElement as HTMLElement;

  function show(pin: PinView, extra: { selected?: boolean; dragging?: boolean; lit?: boolean; describedBy?: string | null } = {}) {
    fixture = TestBed.createComponent(BoardNoteComponent);
    fixture.componentRef.setInput('pin', pin);
    fixture.componentRef.setInput('x', pin.x);
    fixture.componentRef.setInput('y', pin.y);
    for (const [name, value] of Object.entries(extra)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
  }

  const key = (target: Element, name: string, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    return event;
  };

  // ---------- what it looks like (the note has a fixed size, so the lines it shows depend on what is in it) ----------

  it('shows fewer lines of the text when the note has an own note or a state word, so nothing is clipped', () => {
    show(statement('check the door log'), { selected: true });
    const css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');

    expect(css).toMatch(/line-clamp\s*:\s*var\(--lines,\s*3\)/);
    expect(css).toMatch(/:has\(\.own\)[^{]*\{[^}]*--lines\s*:\s*2/);
    expect(css).toMatch(/:has\(\.mark\)[^{]*\{[^}]*--lines\s*:\s*2/);
    expect(css).toMatch(/:has\(\.own\):has\(\.mark\)[^{]*\{[^}]*--lines\s*:\s*1/);
  });

  it('keeps its size: the fix does not change --note-w or --note-h', () => {
    show(statement());
    const css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');

    expect(css).toMatch(/width\s*:\s*var\(--note-w\)/);
    expect(css).toMatch(/height\s*:\s*var\(--note-h\)/);
    expect(css).not.toMatch(/--note-[wh]\s*:\s*[0-9]/);   // the sizes are set by the wall, not here
  });

  // ---------- what it is ----------

  it('is a focusable "draggable note" with a name that says the kind and the words', () => {
    show(statement());

    expect(host().getAttribute('role')).toBe('button');
    expect(host().getAttribute('tabindex')).toBe('0');
    expect(host().getAttribute('aria-roledescription')).toBe('draggable note');
    expect(host().getAttribute('aria-label')).toBe('Statement: Elena Vale: "I left at 21:30."');
  });

  it('adds the player\'s own note to the name when there is one', () => {
    show(statement('Door log says 22:40'));

    expect(host().getAttribute('aria-label')).toBe('Statement: Elena Vale: "I left at 21:30.". Your note: Door log says 22:40');
  });

  it('points to the paragraph that explains the keys', () => {
    show(statement(), { describedBy: 'board-wall-hint' });

    expect(host().getAttribute('aria-describedby')).toBe('board-wall-hint');
  });

  it('reports whether it is selected', () => {
    show(statement());
    expect(host().getAttribute('aria-pressed')).toBe('false');
    expect(host().classList.contains('selected')).toBe(false);

    fixture.componentRef.setInput('selected', true);
    fixture.detectChanges();

    expect(host().getAttribute('aria-pressed')).toBe('true');
    expect(host().classList.contains('selected')).toBe(true);
    expect(host().textContent).toContain('Selected');   // a word, not only an outline
  });

  it('is told where to be with two numbers, the share of the free travel', () => {
    show(statement());

    expect(host().style.getPropertyValue('--x')).toBe('12');
    expect(host().style.getPropertyValue('--y')).toBe('80');

    fixture.componentRef.setInput('x', 55.5);
    fixture.detectChanges();

    expect(host().style.getPropertyValue('--x')).toBe('55.5');
  });

  // ---------- what it shows ----------

  it('shows the kind as a tag, so a statement and an evidence item differ by a word and not by colour alone', () => {
    show(statement());
    expect(host().querySelector('.tag')?.textContent?.trim()).toBe('Statement');
    expect(host().classList.contains('statement')).toBe(true);
    expect(host().classList.contains('evidence')).toBe(false);

    show(exhibit);
    expect(host().querySelector('.tag')?.textContent?.trim()).toBe('Evidence');
    expect(host().classList.contains('evidence')).toBe(true);
  });

  it('shows the words and the player\'s note on its face, and no note line when there is none', () => {
    show(statement());
    expect(host().querySelector('.text')?.textContent).toBe('Elena Vale: "I left at 21:30."');
    expect(host().querySelector('.own')).toBeNull();

    show(statement('Door log says 22:40'));
    expect(host().querySelector('.own')?.textContent).toBe('Door log says 22:40');
  });

  it('prints text only: markup in the words or in the note stays text', () => {
    const markup = '<img src=x onerror=alert(1)><script>alert(2)</script>';
    show({ ...statement(markup), label: markup });

    expect(host().querySelector('img')).toBeNull();
    expect(host().querySelector('script')).toBeNull();
    expect(host().querySelector('.text')?.textContent).toBe(markup);
    expect(host().querySelector('.own')?.textContent).toBe(markup);
  });

  it('marks itself while it is dragged', () => {
    show(statement(), { dragging: true });

    expect(host().classList.contains('dragging')).toBe(true);
  });

  // ---------- keys ----------

  describe('keys', () => {
    let nudges: Nudge[];
    let activated: number;
    let escaped: number;

    beforeEach(() => {
      show(statement());
      nudges = [];
      activated = 0;
      escaped = 0;
      fixture.componentInstance.nudged.subscribe((n) => nudges.push(n));
      fixture.componentInstance.activated.subscribe(() => activated++);
      fixture.componentInstance.escaped.subscribe(() => escaped++);
    });

    it.each([
      ['ArrowLeft', -1, 0],
      ['ArrowRight', 1, 0],
      ['ArrowUp', 0, -1],
      ['ArrowDown', 0, 1],
    ])('%s asks for one step in that direction', (name, dx, dy) => {
      key(host(), name);

      expect(nudges).toEqual([{ dx, dy, big: false }]);
    });

    it('Shift makes the step bigger', () => {
      key(host(), 'ArrowRight', { shiftKey: true });

      expect(nudges).toEqual([{ dx: 1, dy: 0, big: true }]);
    });

    it('an arrow does not scroll the board under the note', () => {
      expect(key(host(), 'ArrowDown').defaultPrevented).toBe(true);
    });

    it('Enter and Space select, and do not scroll or click through', () => {
      const enter = key(host(), 'Enter');
      const space = key(host(), ' ');

      expect(activated).toBe(2);
      expect(enter.defaultPrevented).toBe(true);
      expect(space.defaultPrevented).toBe(true);
    });

    it('Escape is reported', () => {
      key(host(), 'Escape');

      expect(escaped).toBe(1);
    });

    it('does nothing when the key was pressed in something inside the note, not on the note', () => {
      const inner = host().querySelector('.text')!;

      const event = key(inner, 'ArrowRight');
      key(inner, 'Enter');
      key(inner, 'Escape');

      expect(nudges).toEqual([]);
      expect(activated + escaped).toBe(0);
      expect(event.defaultPrevented).toBe(false);
    });

    it.each([['altKey'], ['ctrlKey'], ['metaKey']])('leaves the browser shortcut alone when %s is held', (modifier) => {
      const event = key(host(), 'ArrowLeft', { [modifier]: true });

      expect(nudges).toEqual([]);
      expect(event.defaultPrevented).toBe(false);   // Alt+Left is "back"
    });

    it('ignores the other keys', () => {
      const event = key(host(), 'a');
      key(host(), 'Tab');

      expect(nudges).toEqual([]);
      expect(activated + escaped).toBe(0);
      expect(event.defaultPrevented).toBe(false);
    });
  });

  // ---------- pointer ----------

  it('hands the raw pointer events to the surface, which runs the drag', () => {
    show(statement());
    const seen: string[] = [];
    fixture.componentInstance.grabbed.subscribe(() => seen.push('grabbed'));
    fixture.componentInstance.dragged.subscribe(() => seen.push('dragged'));
    fixture.componentInstance.dropped.subscribe(() => seen.push('dropped'));
    fixture.componentInstance.cancelled.subscribe(() => seen.push('cancelled'));

    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture']) {
      host().dispatchEvent(new MouseEvent(type, { bubbles: true }));
    }

    expect(seen).toEqual(['grabbed', 'dragged', 'dropped', 'cancelled', 'cancelled']);
  });

  // ---------- strings: highlight and pin head ----------

  it('an end of a highlighted string says so with a word, and is marked for the outline', () => {
    show(statement());
    expect(host().classList.contains('lit')).toBe(false);
    expect(host().textContent).not.toContain('Linked');

    fixture.componentRef.setInput('lit', true);
    fixture.detectChanges();

    expect(host().classList.contains('lit')).toBe(true);
    expect(host().querySelector('.tag')?.textContent).toContain('Linked');
  });

  it('can be both selected and linked, and says both', () => {
    show(statement(), { selected: true, lit: true });

    expect(host().querySelector('.tag')?.textContent).toMatch(/Selected\s*·\s*Linked|Selected[\s\S]*Linked/);
  });

  it('reports the pointer coming over it and leaving, and the focus coming and going', () => {
    show(statement());
    const seen: string[] = [];
    fixture.componentInstance.hovered.subscribe((on) => seen.push(`hover ${on}`));
    fixture.componentInstance.focusChanged.subscribe((on) => seen.push(`focus ${on}`));

    host().dispatchEvent(new MouseEvent('pointerenter'));
    host().dispatchEvent(new MouseEvent('pointerleave'));
    host().dispatchEvent(new FocusEvent('focus'));
    host().dispatchEvent(new FocusEvent('blur'));

    expect(seen).toEqual(['hover true', 'hover false', 'focus true', 'focus false']);
  });
});
