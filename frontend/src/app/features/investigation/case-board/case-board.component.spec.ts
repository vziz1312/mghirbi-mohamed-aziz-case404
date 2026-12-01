import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MAX_NOTE_LENGTH, PinKind, PinRef, linkKey } from '../../../core/models/board.model';
import { LinkView, PinView } from '../../../core/utils/board-views';
import { BoardSurfaceComponent } from '../board-surface/board-surface.component';
import { BoardStatus, CaseBoardComponent } from './case-board.component';

const pin = (kind: PinKind, id: number, label: string, note = ''): PinView => ({
  key: `${kind}:${id}`,
  ref: { kind, id },
  kindLabel: kind === 'statement' ? 'Statement' : 'Evidence',
  label,
  note,
  x: 4,
  y: 4,
});
const link = (a: PinView, b: PinView): LinkView => ({ key: linkKey(a.ref, b.ref), a, b });

const said = pin('statement', 30, 'Elena Vale: "I left at 21:30."');
const lie = pin('statement', 31, 'Elena Vale: "I never had a key."');
const log = pin('evidence', 10, 'E01 · Studio door log', 'Tag #2, 22:40');

describe('CaseBoardComponent', () => {
  let fixture: ComponentFixture<CaseBoardComponent>;
  const el = () => fixture.nativeElement as HTMLElement;

  /** The board opens on the wall; most tests here are about the list, so they start by pressing List (`view: 'board'` stays on the wall). */
  function show(
    inputs: { pins?: PinView[]; links?: LinkView[]; canSave?: boolean; status?: BoardStatus | null; view?: 'board' | 'list' } = {},
  ) {
    fixture = TestBed.createComponent(CaseBoardComponent);
    fixture.componentRef.setInput('pins', inputs.pins ?? []);
    fixture.componentRef.setInput('links', inputs.links ?? []);
    fixture.componentRef.setInput('canSave', inputs.canSave ?? true);
    fixture.componentRef.setInput('status', inputs.status ?? null);
    fixture.detectChanges();
    if (inputs.view !== 'board') {
      viewButton('List').click();
      fixture.detectChanges();
    }
  }

  const viewButton = (name: 'Board' | 'List') =>
    Array.from(el().querySelectorAll<HTMLButtonElement>('.views button')).find((b) => b.textContent?.trim() === name)!;

  const update = (name: string, value: unknown) => {
    fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
  };

  /** What a screen reader says: the text without what is aria-hidden, on one line. */
  const accessibleName = (node: Element) => {
    const copy = node.cloneNode(true) as Element;
    copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    return copy.textContent!.replace(/\s+/g, ' ').trim();
  };

  const rows = () => Array.from(el().querySelectorAll<HTMLElement>('[data-pin-row]'));
  const unpinButtons = () => Array.from(el().querySelectorAll<HTMLButtonElement>('button.unpin'));
  const disconnectButtons = () => Array.from(el().querySelectorAll<HTMLButtonElement>('button.disconnect'));
  const fromSelect = () => el().querySelector<HTMLSelectElement>('select[formControlName="from"]')!;
  const toSelect = () => el().querySelector<HTMLSelectElement>('select[formControlName="to"]')!;
  const connectButton = () => el().querySelector<HTMLButtonElement>('form button[type="submit"]')!;
  const live = () => el().querySelector('.status')!;

  function choose(select: HTMLSelectElement, label: string) {
    select.selectedIndex = Array.from(select.options).findIndex((o) => o.textContent?.includes(label));
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  // ---------- the section ----------

  it('has a labelled heading with the number of pins, and says the board is private and stays in this browser', () => {
    show({ pins: [said, log] });

    const section = el().querySelector('section')!;
    expect(section.getAttribute('aria-labelledby')).toBe('board-title');
    expect(el().querySelector('#board-title')?.textContent).toContain('Case board');
    expect(el().querySelector('#board-title .count')?.textContent?.trim()).toBe('2');
    expect(el().textContent).toContain('Only you can see it');
    expect(el().textContent).toContain('stays in this browser');
  });

  it('with nothing pinned, says how to pin and shows no form', () => {
    show();

    expect(el().textContent).toContain('Nothing pinned yet');
    expect(el().querySelector('form')).toBeNull();
    expect(rows().length).toBe(0);
  });

  // ---------- the live region ----------

  it('has a polite live region (role status) in the page even before any message', () => {
    show();

    expect(live().getAttribute('role')).toBe('status');
    expect(live().getAttribute('aria-live')).toBe('polite');
    expect(live().textContent?.trim()).toBe('');
  });

  it('writes the message into the live region', () => {
    show({ status: { id: 1, text: 'Pinned: E01 · Studio door log.' } });

    expect(live().textContent?.trim()).toBe('Pinned: E01 · Studio door log.');
  });

  it('a new message with the same words replaces the line again, so it is read again', () => {
    show({ status: { id: 1, text: 'Already connected.' } });
    const first = live().querySelector('span');

    update('status', { id: 2, text: 'Already connected.' });

    expect(live().querySelector('span')).not.toBe(first);
    expect(live().textContent?.trim()).toBe('Already connected.');
  });

  // ---------- storage notice ----------

  it('says in a neutral notice (not an error) that the board will not be saved when storage fails', () => {
    show({ pins: [said], canSave: false });

    const notice = el().querySelector('.notice')!;
    expect(notice.textContent).toContain('will not be saved in this browser');
    expect(notice.classList.contains('error')).toBe(false);
  });

  it('shows no notice while saving works', () => {
    show({ pins: [said] });

    expect(el().querySelector('.notice')).toBeNull();
  });

  // ---------- pins and notes ----------

  it('lists the pins as rows in the order given, each with its kind and its label', () => {
    show({ pins: [log, said] });

    expect(rows().map((r) => r.textContent)).toEqual([
      expect.stringContaining('Evidence'),
      expect.stringContaining('Statement'),
    ]);
    expect(rows()[0].textContent).toContain('E01 · Studio door log');
    expect(rows()[1].textContent).toContain('Elena Vale: "I left at 21:30."');
  });

  it('gives each note a label that names its pin, a length limit and a counter linked to it', () => {
    show({ pins: [log] });

    const box = el().querySelector<HTMLTextAreaElement>('textarea')!;
    const label = el().querySelector(`label[for="${box.id}"]`)!;
    expect(accessibleName(label)).toBe('Note for E01 · Studio door log');
    expect(box.getAttribute('maxlength')).toBe(String(MAX_NOTE_LENGTH));
    expect(box.value).toBe('Tag #2, 22:40');
    const counter = el().querySelector(`#${box.getAttribute('aria-describedby')}`)!;
    expect(counter.textContent?.trim()).toBe(`13/${MAX_NOTE_LENGTH}`);
  });

  it('typing a note emits the pin and the whole note', () => {
    const sent: { ref: PinRef; note: string }[] = [];
    show({ pins: [said, log] });
    fixture.componentInstance.noteChanged.subscribe((n) => sent.push(n));
    const box = el().querySelectorAll<HTMLTextAreaElement>('textarea')[1];

    box.value = 'Matches the phone log';
    box.dispatchEvent(new Event('input'));

    expect(sent).toEqual([{ ref: log.ref, note: 'Matches the phone log' }]);
  });

  it('prints labels and notes as plain text: markup becomes words, never elements', () => {
    const odd = pin('statement', 40, 'Victor: "<img src=x onerror=alert(1)>"', '<script>alert(2)</script><b>bold</b>');
    show({ pins: [odd], links: [] });

    expect(el().querySelector('img')).toBeNull();
    expect(el().querySelector('script')).toBeNull();
    expect(el().querySelector('b')).toBeNull();
    expect(rows()[0].textContent).toContain('<img src=x onerror=alert(1)>');
    expect(el().querySelector('textarea')!.value).toBe('<script>alert(2)</script><b>bold</b>');
  });

  // ---------- unpin ----------

  it('each Unpin is a real button named after its pin, and emits that pin', () => {
    const unpinned: PinRef[] = [];
    show({ pins: [said, log] });
    fixture.componentInstance.unpinned.subscribe((ref) => unpinned.push(ref));

    expect(unpinButtons().every((b) => b.tagName === 'BUTTON' && b.type === 'button')).toBe(true);
    expect(accessibleName(unpinButtons()[1])).toBe('Unpin E01 · Studio door log');
    unpinButtons()[1].click();

    expect(unpinned).toEqual([log.ref]);
  });

  it('after Unpin, the focus goes to the Unpin button of the row that took its place', async () => {
    show({ pins: [said, lie, log] });

    unpinButtons()[1].click();                 // remove the middle row...
    update('pins', [said, log]);               // ...the page answers with the shorter list
    await fixture.whenStable();

    expect(document.activeElement).toBe(unpinButtons()[1]);   // now the evidence row
    expect(accessibleName(document.activeElement!)).toBe('Unpin E01 · Studio door log');
  });

  it('after Unpin of the last row, the focus goes to the heading of the board', async () => {
    show({ pins: [said, log] });

    unpinButtons()[1].click();
    update('pins', [said]);
    await fixture.whenStable();

    expect(document.activeElement).toBe(el().querySelector('#board-title'));
  });

  // ---------- connect (two native selects) ----------

  it('asks to pin at least two items before it offers to connect', () => {
    show({ pins: [said] });

    expect(el().querySelector('form')).toBeNull();
    expect(el().textContent).toContain('Pin at least two items to connect them');
  });

  it('offers every pin in both selects, labelled From and To, and a Connect button', () => {
    show({ pins: [said, log] });

    // The form field adds its "required" asterisk after the word
    const labels = Array.from(el().querySelectorAll('form .label')).map((l) => l.textContent?.replace('*', '').trim());
    expect(labels).toEqual(['From', 'To']);
    const options = Array.from(fromSelect().options).map((o) => o.textContent?.trim());
    expect(options).toEqual([
      'Choose a pin',
      'Statement: Elena Vale: "I left at 21:30."',
      'Evidence: E01 · Studio door log',
    ]);
    expect(Array.from(toSelect().options).map((o) => o.textContent?.trim())).toEqual(options);
    expect(connectButton().textContent?.trim()).toBe('Connect');
  });

  it('pressing Connect with nothing chosen sends nothing and shows what is missing', () => {
    const asked: unknown[] = [];
    show({ pins: [said, log] });
    fixture.componentInstance.connectRequested.subscribe((c) => asked.push(c));

    connectButton().click();
    fixture.detectChanges();

    expect(asked).toEqual([]);
    expect(el().querySelectorAll('form .error').length).toBe(2);   // From and To
  });

  it('pressing Connect with two pins chosen emits both ends, in the order chosen', () => {
    const asked: { from: PinRef; to: PinRef }[] = [];
    show({ pins: [said, log] });
    fixture.componentInstance.connectRequested.subscribe((c) => asked.push(c));

    choose(fromSelect(), 'E01');
    choose(toSelect(), 'I left at 21:30');
    connectButton().click();

    expect(asked).toEqual([{ from: log.ref, to: said.ref }]);
  });

  it('it does not refuse the same pin twice itself: the page and the service answer with a sentence', () => {
    const asked: unknown[] = [];
    show({ pins: [said, log] });
    fixture.componentInstance.connectRequested.subscribe((c) => asked.push(c));

    choose(fromSelect(), 'E01');
    choose(toSelect(), 'E01');
    connectButton().click();

    expect(asked).toEqual([{ from: log.ref, to: log.ref }]);
  });

  it('empties both selects once the chosen pair has become a connection', () => {
    show({ pins: [said, log] });
    choose(fromSelect(), 'I left at 21:30');
    choose(toSelect(), 'E01');

    update('links', [link(said, log)]);

    expect(fromSelect().selectedIndex).toBe(0);
    expect(toSelect().selectedIndex).toBe(0);
  });

  it('keeps the choices when the pair is not connected (a refusal)', () => {
    show({ pins: [said, log] });
    choose(fromSelect(), 'I left at 21:30');
    choose(toSelect(), 'E01');

    update('status', { id: 1, text: 'Already connected.' });

    expect(fromSelect().selectedIndex).toBe(1);
    expect(toSelect().selectedIndex).toBe(2);
  });

  it('empties the select that held a pin which was just unpinned', () => {
    show({ pins: [said, lie, log] });
    choose(fromSelect(), 'I never had a key');
    choose(toSelect(), 'E01');

    update('pins', [said, log]);

    expect(fromSelect().selectedIndex).toBe(0);   // the removed pin
    expect(toSelect().selectedIndex).toBe(2);     // the other choice stays
  });

  // ---------- connections ----------

  it('says so when there is no connection yet', () => {
    show({ pins: [said, log] });

    expect(el().textContent).toContain('No connection yet');
  });

  it('lists each connection with both ends and a Disconnect button that names them', () => {
    show({ pins: [said, log], links: [link(said, log)] });

    const text = el().querySelector('[data-link-row]')!.textContent!.replace(/\s+/g, ' ');
    expect(text).toContain('Elena Vale: "I left at 21:30."');
    expect(text).toContain('connected with');
    expect(text).toContain('E01 · Studio door log');
    expect(accessibleName(disconnectButtons()[0])).toBe(
      'Disconnect Elena Vale: "I left at 21:30." from E01 · Studio door log',
    );
  });

  it('Disconnect emits both ends', () => {
    const asked: { a: PinRef; b: PinRef }[] = [];
    show({ pins: [said, log], links: [link(said, log)] });
    fixture.componentInstance.disconnected.subscribe((c) => asked.push(c));

    disconnectButtons()[0].click();

    expect(asked).toEqual([{ a: said.ref, b: log.ref }]);
  });

  it('after Disconnect, the focus goes to the next Disconnect button, or to the heading when there is none', async () => {
    show({ pins: [said, lie, log], links: [link(said, log), link(lie, log)] });

    disconnectButtons()[0].click();
    update('links', [link(lie, log)]);
    await fixture.whenStable();
    expect(document.activeElement).toBe(disconnectButtons()[0]);

    disconnectButtons()[0].click();
    update('links', []);
    await fixture.whenStable();
    expect(document.activeElement).toBe(el().querySelector('#board-title'));
  });

  // ---------- Board / List ----------

  describe('Board and List views', () => {
    const wall = () => el().querySelector('app-board-surface');
    const pressed = (name: 'Board' | 'List') => viewButton(name).getAttribute('aria-pressed');

    it('opens on the Board view: the wall is shown and the list is not', () => {
      show({ pins: [said, log], view: 'board' });

      expect(wall()).not.toBeNull();
      expect(el().querySelectorAll('app-board-note').length).toBe(2);
      expect(rows().length).toBe(0);
      expect(el().querySelector('form')).toBeNull();
    });

    it('has two real buttons in a labelled group, and the pressed one says which view it is', () => {
      show({ pins: [said], view: 'board' });

      expect(el().querySelector('.views')?.getAttribute('aria-label')).toBe('Board view');
      expect(Array.from(el().querySelectorAll('.views button')).map((b) => b.textContent?.trim())).toEqual(['Board', 'List']);
      expect(pressed('Board')).toBe('true');
      expect(pressed('List')).toBe('false');
    });

    it('List shows the rows, the connect form and the connections instead of the wall', () => {
      show({ pins: [said, log], links: [link(said, log)], view: 'board' });

      viewButton('List').click();
      fixture.detectChanges();

      expect(wall()).toBeNull();
      expect(rows().length).toBe(2);
      expect(el().querySelector('form')).not.toBeNull();
      expect(el().querySelectorAll('[data-link-row]').length).toBe(1);   // the connections are always readable in the list
      expect(pressed('List')).toBe('true');
      expect(pressed('Board')).toBe('false');
    });

    it('goes back to the wall with the Board button', () => {
      show({ pins: [said], view: 'board' });
      viewButton('List').click();
      fixture.detectChanges();

      viewButton('Board').click();
      fixture.detectChanges();

      expect(wall()).not.toBeNull();
      expect(rows().length).toBe(0);
    });

    it('keeps the chosen view when pins come and go', () => {
      show({ pins: [said], view: 'list' });

      update('pins', [said, log]);

      expect(wall()).toBeNull();
      expect(rows().length).toBe(2);
    });

    it('shows the toggle and the same empty sentence in both views when nothing is pinned', () => {
      show({ view: 'board' });
      expect(el().textContent).toContain('Nothing pinned yet');
      expect(wall()).toBeNull();
      expect(el().querySelector('.views')).not.toBeNull();

      viewButton('List').click();
      fixture.detectChanges();
      expect(el().textContent).toContain('Nothing pinned yet');
    });

    it('the live region and the privacy line are there in both views', () => {
      show({ pins: [said], view: 'board' });

      expect(live()).not.toBeNull();
      expect(el().textContent).toContain('Only you can see it');
    });

    it('passes the pins, with their places, to the wall', () => {
      show({ pins: [{ ...said, x: 33, y: 66 }], view: 'board' });

      const note = el().querySelector<HTMLElement>('app-board-note')!;
      expect(note.style.getPropertyValue('--x')).toBe('33');
      expect(note.style.getPropertyValue('--y')).toBe('66');
    });

    it('passes up what the wall reports: a move and a sentence', () => {
      show({ pins: [said], view: 'board' });
      const moves: { ref: PinRef; x: number; y: number }[] = [];
      const sentences: string[] = [];
      fixture.componentInstance.moved.subscribe((m) => moves.push(m));
      fixture.componentInstance.message.subscribe((m) => sentences.push(m));

      el().querySelector('app-board-note')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));

      expect(moves).toEqual([{ ref: said.ref, x: 6, y: 4 }]);
      expect(sentences).toEqual(['Moved Elena Vale: "I left at 21:30." to 6% across, 4% down.']);
    });

    describe('Skip the board', () => {
      const skip = () => el().querySelector<HTMLAnchorElement>('a.skip')!;

      it('is the first stop before the wall, and only exists in the Board view', () => {
        show({ pins: [said, log], view: 'board' });

        expect(skip().textContent?.trim()).toBe('Skip the board');
        expect(skip().compareDocumentPosition(wall()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

        viewButton('List').click();
        fixture.detectChanges();
        expect(el().querySelector('a.skip')).toBeNull();
      });

      it('moves the focus to the line after the wall, without leaving the page', () => {
        show({ pins: [said, log], view: 'board' });
        document.body.appendChild(el());   // focus() needs the node to be in the document
        const click = new MouseEvent('click', { bubbles: true, cancelable: true });

        skip().dispatchEvent(click);

        expect(click.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(el().querySelector('.board-end'));
        expect(el().querySelector('.board-end')?.textContent).toContain('End of the board');
        el().remove();
      });
    });

    describe('strings and actions of the wall', () => {
      const surface = () => fixture.debugElement.query(By.directive(BoardSurfaceComponent)).componentInstance as BoardSurfaceComponent;

      it('passes the links to the wall, so the strings made in the List view are drawn', () => {
        show({ pins: [said, log], links: [link(said, log)], view: 'board' });

        expect(surface().links()).toEqual([link(said, log)]);
      });

      it('passes up the connection the wall asks for, the string it cuts and the note it unpins', () => {
        show({ pins: [said, log], view: 'board' });
        const asked: { from: PinRef; to: PinRef }[] = [];
        const cut: { a: PinRef; b: PinRef }[] = [];
        const unpinned: PinRef[] = [];
        fixture.componentInstance.connectRequested.subscribe((r) => asked.push(r));
        fixture.componentInstance.disconnected.subscribe((r) => cut.push(r));
        fixture.componentInstance.unpinned.subscribe((r) => unpinned.push(r));

        surface().connectRequested.emit({ from: said.ref, to: log.ref });
        surface().disconnected.emit({ a: said.ref, b: log.ref });
        surface().unpinned.emit(log.ref);

        expect(asked).toEqual([{ from: said.ref, to: log.ref }]);
        expect(cut).toEqual([{ a: said.ref, b: log.ref }]);
        expect(unpinned).toEqual([log.ref]);
      });
    });
  });
});
