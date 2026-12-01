import { BoardData, KnownIds, MAX_LINKS, MAX_NOTE_LENGTH, MAX_PINS } from '../models/board.model';
import { defaultSlot } from './board-layout';
import { boardKey, parseBoard, readBoard, writeBoard } from './board-storage';

const ids = (...values: number[]): ReadonlySet<number> => new Set(values);
const known: KnownIds = { statementIds: ids(30, 31, 40), evidenceIds: ids(10, 11) };
const S = (id: number) => ({ kind: 'statement', id }) as const;
const E = (id: number) => ({ kind: 'evidence', id }) as const;

const stored = (value: unknown) => JSON.stringify(value);
// `board` writes the OLD format (version 1, no positions): the shape every saved board had before the wall.
const board = (pins: unknown[], links: unknown[] = []) => stored({ version: 1, pins, links });
const boardV2 = (pins: unknown[], links: unknown[] = []) => stored({ version: 2, pins, links });

describe('board storage', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  describe('boardKey', () => {
    it('follows the convention of the private notes, with the username and the case id', () => {
      expect(boardKey('nora', 7)).toBe('case404.board.nora.7');
    });

    it('is different for another user and for another case', () => {
      expect(boardKey('nora', 7)).not.toBe(boardKey('victor', 7));
      expect(boardKey('nora', 7)).not.toBe(boardKey('nora', 8));
    });
  });

  describe('parseBoard: what is accepted', () => {
    it('nothing stored gives an empty board', () => {
      expect(parseBoard(null, known)).toEqual({ version: 2, pins: [], links: [] });
    });

    it('a valid board comes back as it was saved', () => {
      const saved: BoardData = {
        version: 2,
        pins: [{ ...S(30), note: 'Says she left at 21:30', x: 12.5, y: 80 }, { ...E(11), note: '', x: 0, y: 100 }],
        links: [{ a: S(30), b: E(11) }],
      };

      expect(parseBoard(stored(saved), known)).toEqual(saved);
    });

    it('keeps the order in which the pins were made', () => {
      const result = parseBoard(board([{ ...E(11), note: '' }, { ...S(30), note: '' }, { ...E(10), note: '' }]), known);

      expect(result.pins.map((p) => `${p.kind}:${p.id}`)).toEqual(['evidence:11', 'statement:30', 'evidence:10']);
    });

    it('a note with markup is kept as the plain text it is', () => {
      const note = '<img src=x onerror=alert(1)> <script>alert(2)</script>';

      expect(parseBoard(board([{ ...S(30), note }]), known).pins[0].note).toBe(note);
    });
  });

  describe('parseBoard: what is refused', () => {
    it.each([
      ['text that is not JSON', '{not json'],
      ['an empty string', ''],
      ['JSON null', 'null'],
      ['a number', '5'],
      ['an array', '[]'],
      ['a text', '"hello"'],
      ['a missing version', stored({ pins: [{ ...S(30), note: '' }], links: [] })],
      ['a future version', stored({ version: 3, pins: [{ ...S(30), note: '', x: 1, y: 1 }], links: [] })],
      ['version 0', stored({ version: 0, pins: [{ ...S(30), note: '' }], links: [] })],
      ['a version written as text', stored({ version: '1', pins: [{ ...S(30), note: '' }], links: [] })],
    ])('%s gives an empty board', (_name, raw) => {
      expect(parseBoard(raw, known)).toEqual({ version: 2, pins: [], links: [] });
    });

    it('pins or links that are not arrays give an empty list, not an error', () => {
      const raw = stored({ version: 1, pins: 'x', links: { a: 1 } });

      expect(parseBoard(raw, known)).toEqual({ version: 2, pins: [], links: [] });
    });

    it.each([
      ['an unknown kind', { kind: 'suspect', id: 30, note: '' }],
      ['an id written as text', { kind: 'statement', id: '30', note: '' }],
      ['an id with decimals', { kind: 'statement', id: 30.5, note: '' }],
      ['no id', { kind: 'statement', note: '' }],
      ['null', null],
      ['a text', 'statement:30'],
    ])('drops a pin with %s and keeps the good ones', (_name, bad) => {
      const result = parseBoard(board([bad, { ...S(31), note: '' }]), known);

      expect(result.pins).toMatchObject([{ ...S(31), note: '' }]);
    });

    it('drops the pins whose statement or evidence no longer exists', () => {
      const result = parseBoard(board([{ ...S(30), note: '' }, { ...S(99), note: '' }, { ...E(77), note: '' }]), known);

      expect(result.pins).toMatchObject([{ ...S(30), note: '' }]);
    });

    it('a statement id is not mistaken for an evidence id', () => {
      // 40 exists as a statement only, 10 as evidence only
      const result = parseBoard(board([{ ...E(40), note: '' }, { ...S(10), note: '' }]), known);

      expect(result.pins).toEqual([]);
    });

    it('keeps a pin once when it is stored twice', () => {
      const result = parseBoard(board([{ ...S(30), note: 'first' }, { ...S(30), note: 'second' }]), known);

      expect(result.pins).toMatchObject([{ ...S(30), note: 'first' }]);
    });

    it('a note that is not text becomes an empty note', () => {
      const result = parseBoard(board([{ ...S(30), note: 42 }, { ...S(31) }]), known);

      expect(result.pins).toMatchObject([{ ...S(30), note: '' }, { ...S(31), note: '' }]);
    });

    it('cuts a note that is longer than the cap', () => {
      const result = parseBoard(board([{ ...S(30), note: 'x'.repeat(MAX_NOTE_LENGTH + 100) }]), known);

      expect(result.pins[0].note).toHaveLength(MAX_NOTE_LENGTH);
    });

    it('keeps at most the maximum number of pins', () => {
      const many: KnownIds = { statementIds: new Set(Array.from({ length: MAX_PINS + 10 }, (_, i) => i + 1)), evidenceIds: ids() };
      const pins = Array.from({ length: MAX_PINS + 10 }, (_, i) => ({ ...S(i + 1), note: '' }));

      expect(parseBoard(board(pins), many).pins).toHaveLength(MAX_PINS);
    });
  });

  describe('parseBoard: positions and the version 1 migration', () => {
    const at = (ref: ReturnType<typeof S> | ReturnType<typeof E>, x: unknown, y: unknown) => ({ ...ref, note: '', x, y });

    it('a version 1 board (no positions) is read, and its pins get the default grid in order', () => {
      const result = parseBoard(board([{ ...S(30), note: 'a' }, { ...E(11), note: 'b' }, { ...S(31), note: 'c' }]), known);

      expect(result.version).toBe(2);
      expect(result.pins).toEqual([
        { ...S(30), note: 'a', ...defaultSlot(0) },
        { ...E(11), note: 'b', ...defaultSlot(1) },
        { ...S(31), note: 'c', ...defaultSlot(2) },
      ]);
    });

    it('a version 1 board keeps its connections', () => {
      const result = parseBoard(board([{ ...S(30), note: '' }, { ...E(11), note: '' }], [{ a: S(30), b: E(11) }]), known);

      expect(result.links).toEqual([{ a: S(30), b: E(11) }]);
    });

    it('a version 1 board that carries positions anyway does not use them', () => {
      const result = parseBoard(board([at(S(30), 50, 50)]), known);

      expect(result.pins[0]).toMatchObject(defaultSlot(0));
    });

    it('reading a version 1 board writes nothing: it is only migrated by the next change', () => {
      const write = vi.spyOn(Storage.prototype, 'setItem');
      localStorage.setItem('k', board([{ ...S(30), note: '' }]));
      write.mockClear();

      readBoard('k', known);

      expect(write).not.toHaveBeenCalled();
      expect(JSON.parse(localStorage.getItem('k')!).version).toBe(1);
    });

    it('migrating twice gives the same places, so a board never jumps around', () => {
      const raw = board([{ ...S(30), note: '' }, { ...E(10), note: '' }]);

      expect(parseBoard(raw, known)).toEqual(parseBoard(raw, known));
    });

    it('a version 2 position is kept as it is', () => {
      expect(parseBoard(boardV2([at(S(30), 33.3, 71.2)]), known).pins[0]).toMatchObject({ x: 33.3, y: 71.2 });
    });

    it.each([
      ['below 0', -20, 0],
      ['above 100', 250, 100],
      ['far outside', -1e9, 0],
    ])('a position %s is clamped inside the board', (_name, given, expected) => {
      const result = parseBoard(boardV2([at(S(30), given, given)]), known);

      expect(result.pins[0]).toMatchObject({ x: expected, y: expected });
    });

    it('a position is rounded to one decimal', () => {
      expect(parseBoard(boardV2([at(S(30), 10.04, 20.06)]), known).pins[0]).toMatchObject({ x: 10, y: 20.1 });
    });

    it.each([
      ['missing', undefined],
      ['text', '30'],
      ['null (what JSON makes of NaN and Infinity)', null],
      ['an object', { v: 1 }],
      ['a list', [1]],
      ['a boolean', true],
    ])('a version 2 pin whose x is %s is KEPT and gets the next free place', (_name, bad) => {
      const result = parseBoard(boardV2([at(S(30), bad, 40), at(E(10), 60, 60)]), known);

      expect(result.pins).toHaveLength(2);
      expect(result.pins[0]).toMatchObject({ ...S(30), ...defaultSlot(0) });
      expect(result.pins[1]).toMatchObject({ x: 60, y: 60 });
    });

    it('a pin with only one good coordinate does not keep half of it', () => {
      const result = parseBoard(boardV2([at(S(30), 70, 'x')]), known);

      expect(result.pins[0]).toMatchObject(defaultSlot(0));
    });

    it('the fallback place never lands on a pin that is already there', () => {
      const taken = defaultSlot(0);   // a good pin sits exactly on the first place of the grid
      const result = parseBoard(boardV2([at(S(31), taken.x, taken.y), at(S(30), 'bad', 'bad')]), known);

      expect(result.pins[1]).toMatchObject(defaultSlot(1));
    });

    it('every pin of a full board ends up inside the board, whatever was stored', () => {
      const many: KnownIds = { statementIds: new Set(Array.from({ length: MAX_PINS }, (_, i) => i + 1)), evidenceIds: ids() };
      const pins = Array.from({ length: MAX_PINS }, (_, i) => at(S(i + 1), i % 2 ? -5 : 'bad', i % 3 ? 999 : null));

      for (const p of parseBoard(boardV2(pins), many).pins) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(100);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(100);
      }
    });
  });

  describe('parseBoard: connections', () => {
    const pins = [{ ...S(30), note: '' }, { ...S(31), note: '' }, { ...E(10), note: '' }, { ...E(11), note: '' }];

    it('drops a connection when one end is not a pin', () => {
      const result = parseBoard(board(pins, [{ a: S(30), b: E(11) }, { a: S(30), b: S(40) }]), known);

      expect(result.links).toEqual([{ a: S(30), b: E(11) }]);   // statement 40 exists but was never pinned
    });

    it('drops a connection whose pin was dropped because its item no longer exists', () => {
      const withStale = [...pins, { ...E(77), note: '' }];

      const result = parseBoard(board(withStale, [{ a: S(30), b: E(77) }]), known);

      expect(result.links).toEqual([]);
    });

    it('drops a connection from a pin to itself', () => {
      expect(parseBoard(board(pins, [{ a: S(30), b: S(30) }]), known).links).toEqual([]);
    });

    it('keeps one connection when it is stored twice, even in the other order', () => {
      const result = parseBoard(board(pins, [{ a: S(30), b: E(11) }, { a: E(11), b: S(30) }, { a: S(30), b: E(11) }]), known);

      expect(result.links).toEqual([{ a: S(30), b: E(11) }]);
    });

    it.each([
      ['an end that is missing', { a: S(30) }],
      ['an end with a bad shape', { a: S(30), b: { kind: 'evidence', id: '11' } }],
      ['null', null],
      ['a text', 'x'],
    ])('drops a connection with %s', (_name, bad) => {
      expect(parseBoard(board(pins, [bad]), known).links).toEqual([]);
    });

    it('keeps at most the maximum number of connections', () => {
      const ids60 = Array.from({ length: MAX_PINS }, (_, i) => i + 1);
      const many: KnownIds = { statementIds: new Set(ids60), evidenceIds: ids() };
      const manyPins = ids60.map((id) => ({ ...S(id), note: '' }));
      const links: unknown[] = [];
      for (let a = 1; a <= 20 && links.length < MAX_LINKS + 20; a++) {
        for (let b = a + 1; b <= 20; b++) {
          links.push({ a: S(a), b: S(b) });   // 190 different pairs
        }
      }

      expect(parseBoard(board(manyPins, links), many).links).toHaveLength(MAX_LINKS);
    });
  });

  describe('readBoard', () => {
    it('reads and cleans what is saved under the key', () => {
      localStorage.setItem('k', board([{ ...S(30), note: 'n' }, { ...S(99), note: '' }]));

      const result = readBoard('k', known);

      expect(result.storageWorks).toBe(true);
      expect(result.data.pins).toMatchObject([{ ...S(30), note: 'n' }]);
    });

    it('nothing saved is an empty board, and the storage works', () => {
      expect(readBoard('k', known)).toEqual({ data: { version: 2, pins: [], links: [] }, storageWorks: true });
    });

    it('blocked storage gives an empty board and says the storage does not work, without throwing', () => {
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new DOMException('blocked', 'SecurityError');
      });

      expect(() => readBoard('k', known)).not.toThrow();
      expect(readBoard('k', known)).toEqual({ data: { version: 2, pins: [], links: [] }, storageWorks: false });
    });
  });

  describe('writeBoard', () => {
    const data: BoardData = { version: 2, pins: [{ ...S(30), note: 'n', x: 4, y: 4 }], links: [] };

    it('saves the board as JSON under the key and says so', () => {
      expect(writeBoard('k', data)).toBe(true);

      expect(JSON.parse(localStorage.getItem('k')!)).toEqual(data);
    });

    it('a full or blocked storage gives false and throws nothing', () => {
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('full', 'QuotaExceededError');
      });

      expect(() => writeBoard('k', data)).not.toThrow();
      expect(writeBoard('k', data)).toBe(false);
    });
  });
});
