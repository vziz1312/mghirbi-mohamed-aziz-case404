import { TestBed } from '@angular/core/testing';
import { KnownIds, MAX_LINKS, MAX_NOTE_LENGTH, MAX_PINS } from '../models/board.model';
import { boardKey } from '../utils/board-storage';
import { BoardService } from './board.service';

const ids = (...values: number[]): ReadonlySet<number> => new Set(values);
const known: KnownIds = { statementIds: ids(30, 31, 40), evidenceIds: ids(10, 11) };
const S = (id: number) => ({ kind: 'statement', id }) as const;
const E = (id: number) => ({ kind: 'evidence', id }) as const;

const savedBoard = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null');

describe('BoardService', () => {
  let service: BoardService;
  const KEY = boardKey('nora', 7);

  beforeEach(() => {
    localStorage.clear();
    service = TestBed.inject(BoardService);
  });

  afterEach(() => vi.restoreAllMocks());

  // ---------- closed ----------

  it('starts closed and empty, and saving is possible', () => {
    expect(service.isOpen()).toBe(false);
    expect(service.pins()).toEqual([]);
    expect(service.links()).toEqual([]);
    expect(service.canSave()).toBe(true);
  });

  it('while closed nothing can be pinned, connected or written', () => {
    expect(service.pin(S(30))).toBe('board-closed');
    expect(service.connect(S(30), E(10))).toBe('board-closed');
    expect(service.unpin(S(30))).toBe(false);
    expect(service.setNote(S(30), 'x')).toBe(false);
    expect(localStorage.length).toBe(0);
  });

  // ---------- opening ----------

  it('open() shows what was saved, and writes nothing', () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({ version: 1, pins: [{ ...S(30), note: 'n' }, { ...E(10), note: '' }], links: [{ a: S(30), b: E(10) }] }),
    );
    const write = vi.spyOn(Storage.prototype, 'setItem');

    service.open('nora', 7, known);

    expect(service.isOpen()).toBe(true);
    expect(service.pins()).toEqual([{ ...S(30), note: 'n' }, { ...E(10), note: '' }]);
    expect(service.links()).toEqual([{ a: S(30), b: E(10) }]);
    expect(write).not.toHaveBeenCalled();
  });

  it('open() drops the pins whose statement or evidence no longer exists, and their connections', () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({ version: 1, pins: [{ ...S(30), note: '' }, { ...S(99), note: '' }], links: [{ a: S(30), b: S(99) }] }),
    );

    service.open('nora', 7, known);

    expect(service.pins()).toEqual([{ ...S(30), note: '' }]);
    expect(service.links()).toEqual([]);
  });

  it('open() with damaged data starts from an empty board that works, and the next change replaces the damage', () => {
    localStorage.setItem(KEY, '{this is not json');

    service.open('nora', 7, known);
    expect(service.pins()).toEqual([]);
    service.pin(S(30));

    expect(savedBoard(KEY).pins).toEqual([{ ...S(30), note: '' }]);
  });

  // ---------- pin / unpin ----------

  it('pin() adds a pin with an empty note, saves it, and shows it as pinned', () => {
    service.open('nora', 7, known);

    expect(service.pin(S(30))).toBe('pinned');
    expect(service.pin(E(10))).toBe('pinned');

    expect(service.pins()).toEqual([{ ...S(30), note: '' }, { ...E(10), note: '' }]);
    expect(service.isPinned(S(30))).toBe(true);
    expect(service.pinnedStatementIds()).toEqual(new Set([30]));
    expect(service.pinnedEvidenceIds()).toEqual(new Set([10]));
    expect(savedBoard(KEY).pins).toHaveLength(2);
  });

  it('pinning the same item twice does not make a second pin', () => {
    service.open('nora', 7, known);
    service.pin(S(30));

    expect(service.pin(S(30))).toBe('already-pinned');

    expect(service.pins()).toHaveLength(1);
  });

  it('a statement and an evidence item with the same id are two different pins', () => {
    const same: KnownIds = { statementIds: ids(5), evidenceIds: ids(5) };
    service.open('nora', 7, same);

    expect(service.pin(S(5))).toBe('pinned');
    expect(service.pin(E(5))).toBe('pinned');
  });

  it('pin() refuses an item that is not in this case', () => {
    service.open('nora', 7, known);

    expect(service.pin(S(99))).toBe('unknown-item');
    expect(service.pin(E(40))).toBe('unknown-item');   // 40 is a statement id, not an evidence id

    expect(service.pins()).toEqual([]);
    expect(localStorage.length).toBe(0);
  });

  it('pin() stops at the maximum number of pins', () => {
    const many: KnownIds = { statementIds: new Set(Array.from({ length: MAX_PINS + 1 }, (_, i) => i + 1)), evidenceIds: ids() };
    service.open('nora', 7, many);

    for (let id = 1; id <= MAX_PINS; id++) {
      expect(service.pin(S(id))).toBe('pinned');
    }

    expect(service.pin(S(MAX_PINS + 1))).toBe('limit-reached');
    expect(service.pins()).toHaveLength(MAX_PINS);
  });

  it('unpin() removes the pin and saves', () => {
    service.open('nora', 7, known);
    service.pin(S(30));
    service.pin(S(31));

    expect(service.unpin(S(30))).toBe(true);

    expect(service.pins()).toEqual([{ ...S(31), note: '' }]);
    expect(savedBoard(KEY).pins).toEqual([{ ...S(31), note: '' }]);
  });

  it('unpin() of something that is not pinned does nothing', () => {
    service.open('nora', 7, known);

    expect(service.unpin(S(30))).toBe(false);
  });

  it('removing a pin removes its connections, and only its connections', () => {
    service.open('nora', 7, known);
    [S(30), S(31), E(10), E(11)].forEach((ref) => service.pin(ref));
    service.connect(S(30), E(10));
    service.connect(E(11), S(30));   // the pin is the second end here: it must go too
    service.connect(S(31), E(10));

    service.unpin(S(30));

    expect(service.links()).toEqual([{ a: S(31), b: E(10) }]);
    expect(savedBoard(KEY).links).toEqual([{ a: S(31), b: E(10) }]);
  });

  it('toggle() pins, then unpins', () => {
    service.open('nora', 7, known);

    expect(service.toggle(S(30))).toBe('pinned');
    expect(service.toggle(S(30))).toBe('unpinned');

    expect(service.pins()).toEqual([]);
  });

  // ---------- connect / disconnect ----------

  it('connect() joins two pinned items and saves', () => {
    service.open('nora', 7, known);
    service.pin(S(30));
    service.pin(E(10));

    expect(service.connect(S(30), E(10))).toBe('connected');

    expect(service.links()).toEqual([{ a: S(30), b: E(10) }]);
    expect(savedBoard(KEY).links).toEqual([{ a: S(30), b: E(10) }]);
  });

  it('the same two pins cannot be connected twice, in either order', () => {
    service.open('nora', 7, known);
    service.pin(S(30));
    service.pin(E(10));
    service.connect(S(30), E(10));

    expect(service.connect(S(30), E(10))).toBe('already-connected');
    expect(service.connect(E(10), S(30))).toBe('already-connected');

    expect(service.links()).toHaveLength(1);
  });

  it('a pin cannot be connected to itself', () => {
    service.open('nora', 7, known);
    service.pin(S(30));

    expect(service.connect(S(30), S(30))).toBe('same-pin');
    expect(service.links()).toEqual([]);
  });

  it('both ends must be pinned', () => {
    service.open('nora', 7, known);
    service.pin(S(30));

    expect(service.connect(S(30), E(10))).toBe('not-pinned');
    expect(service.connect(E(10), S(30))).toBe('not-pinned');
    expect(service.links()).toEqual([]);
  });

  it('connect() stops at the maximum number of connections', () => {
    const many: KnownIds = { statementIds: new Set(Array.from({ length: 20 }, (_, i) => i + 1)), evidenceIds: ids() };
    service.open('nora', 7, many);
    for (let id = 1; id <= 20; id++) {
      service.pin(S(id));
    }
    let made = 0;
    for (let a = 1; a <= 20; a++) {
      for (let b = a + 1; b <= 20 && made < MAX_LINKS; b++) {
        expect(service.connect(S(a), S(b))).toBe('connected');
        made++;
      }
    }

    // The pairs were made in order (1-2, 1-3 ... ), so 19-20 is certainly a new pair: only the cap can refuse it
    expect(service.connect(S(19), S(20))).toBe('limit-reached');
    expect(service.links()).toHaveLength(MAX_LINKS);
  });

  it('disconnect() removes one connection, whichever order is given, and saves', () => {
    service.open('nora', 7, known);
    service.pin(S(30));
    service.pin(E(10));
    service.pin(E(11));
    service.connect(S(30), E(10));
    service.connect(S(30), E(11));

    expect(service.disconnect(E(10), S(30))).toBe(true);

    expect(service.links()).toEqual([{ a: S(30), b: E(11) }]);
    expect(savedBoard(KEY).links).toEqual([{ a: S(30), b: E(11) }]);
  });

  it('disconnect() of two pins that are not connected does nothing', () => {
    service.open('nora', 7, known);
    service.pin(S(30));
    service.pin(E(10));

    expect(service.disconnect(S(30), E(10))).toBe(false);
  });

  // ---------- notes ----------

  it('setNote() writes the note of a pin and saves it', () => {
    service.open('nora', 7, known);
    service.pin(S(30));

    expect(service.setNote(S(30), 'Says 21:30, door log says 22:40')).toBe(true);

    expect(service.pins()[0].note).toBe('Says 21:30, door log says 22:40');
    expect(savedBoard(KEY).pins[0].note).toBe('Says 21:30, door log says 22:40');
  });

  it('a note is cut to the maximum length', () => {
    service.open('nora', 7, known);
    service.pin(S(30));

    service.setNote(S(30), 'x'.repeat(MAX_NOTE_LENGTH + 120));

    expect(service.pins()[0].note).toHaveLength(MAX_NOTE_LENGTH);
    expect(savedBoard(KEY).pins[0].note).toHaveLength(MAX_NOTE_LENGTH);
  });

  it('a note on something that is not pinned is refused', () => {
    service.open('nora', 7, known);

    expect(service.setNote(S(30), 'x')).toBe(false);
    expect(localStorage.length).toBe(0);
  });

  it('a note is plain text: markup is stored and returned exactly as typed', () => {
    service.open('nora', 7, known);
    service.pin(S(30));
    const note = '<img src=x onerror=alert(1)><script>alert(2)</script>';

    service.setNote(S(30), note);

    expect(service.pins()[0].note).toBe(note);
    expect(savedBoard(KEY).pins[0].note).toBe(note);
  });

  // ---------- persistence: per case, per user ----------

  it('each case has its own board', () => {
    service.open('nora', 7, known);
    service.pin(S(30));

    service.open('nora', 8, known);
    expect(service.pins()).toEqual([]);   // the board of case 7 never shows on case 8
    service.pin(E(10));

    service.open('nora', 7, known);
    expect(service.pins()).toEqual([{ ...S(30), note: '' }]);
    expect(savedBoard(boardKey('nora', 8)).pins).toEqual([{ ...E(10), note: '' }]);
  });

  it('each user has their own board on the same case', () => {
    service.open('nora', 7, known);
    service.pin(S(30));

    service.open('victor', 7, known);
    expect(service.pins()).toEqual([]);
    service.pin(S(31));

    service.open('nora', 7, known);
    expect(service.pins()).toEqual([{ ...S(30), note: '' }]);
    expect(savedBoard(boardKey('victor', 7)).pins).toEqual([{ ...S(31), note: '' }]);
  });

  it('a board comes back with its pins, connections and notes after close() and open()', () => {
    service.open('nora', 7, known);
    service.pin(S(30));
    service.pin(E(10));
    service.connect(S(30), E(10));
    service.setNote(E(10), 'Door log, 22:40');

    service.close();
    expect(service.pins()).toEqual([]);   // memory is wiped...
    expect(service.isOpen()).toBe(false);
    service.open('nora', 7, known);

    expect(service.pins()).toEqual([{ ...S(30), note: '' }, { ...E(10), note: 'Door log, 22:40' }]);   // ...the browser kept it
    expect(service.links()).toEqual([{ a: S(30), b: E(10) }]);
  });

  it('close() does not delete what is saved', () => {
    service.open('nora', 7, known);
    service.pin(S(30));

    service.close();

    expect(savedBoard(KEY).pins).toHaveLength(1);
  });

  // ---------- blocked or full storage ----------

  it('blocked storage on open: the board still works in memory, and says it will not be saved', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });

    service.open('nora', 7, known);

    expect(service.canSave()).toBe(false);
    expect(service.pin(S(30))).toBe('pinned');
    expect(service.connect(S(30), S(30))).toBe('same-pin');
    expect(service.pins()).toEqual([{ ...S(30), note: '' }]);
  });

  it('full storage on a change: nothing throws, the change is kept in memory, and canSave turns false', () => {
    service.open('nora', 7, known);
    expect(service.canSave()).toBe(true);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });

    expect(() => service.pin(S(30))).not.toThrow();

    expect(service.pins()).toEqual([{ ...S(30), note: '' }]);
    expect(service.canSave()).toBe(false);
  });

  it('canSave turns true again after a change that could be saved', () => {
    service.open('nora', 7, known);
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    service.pin(S(30));
    expect(service.canSave()).toBe(false);

    write.mockRestore();
    service.pin(S(31));

    expect(service.canSave()).toBe(true);
    expect(savedBoard(KEY).pins).toHaveLength(2);   // the earlier pin is saved with it
  });

  it('close() makes saving possible again, so the next board does not start with a warning', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    service.open('nora', 7, known);
    expect(service.canSave()).toBe(false);

    service.close();

    expect(service.canSave()).toBe(true);
  });
});
