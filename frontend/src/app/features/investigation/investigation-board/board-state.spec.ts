import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  BoardState,
  CARD_SIZES,
  KnownIds,
  MAX_CARDS,
  MAX_LABEL_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_STRINGS,
  add,
  cardAt,
  centre,
  clamp,
  connect,
  disconnect,
  drawnStrings,
  emptyBoard,
  freeSpot,
  move,
  parse,
  remove,
  setKind,
  setLabel,
  setText,
  stringId,
  trail,
} from './board-state';

const suspects = [{ id: 3, name: 'Felix' }];
const evidence = [{ id: 7, code: 'E07', name: 'Key card log' }];
const known: KnownIds = { suspectIds: new Set([3]), evidenceIds: new Set([7]) };

const FELIX = 'suspect:3';
const E07 = 'evidence:7';
const ID = stringId(FELIX, E07);

/** Felix and E07 on the board, not connected. */
function twoCards(): BoardState {
  const one = add(emptyBoard(), { kind: 'suspect', refId: 3 }, 10, 20);
  return add(one, { kind: 'evidence', refId: 7 }, 300, 200);
}

const connected = () => connect(twoCards(), FELIX, E07);

describe('board state', () => {
  describe('add', () => {
    it('puts a suspect, an exhibit and a note where they were dropped', () => {
      const board = add(twoCards(), { kind: 'note' }, 50, 60);

      expect(board.cards).toEqual([
        { key: FELIX, kind: 'suspect', refId: 3, x: 10, y: 20 },
        { key: E07, kind: 'evidence', refId: 7, x: 300, y: 200 },
        { key: 'note:1', kind: 'note', text: '', x: 50, y: 60 },
      ]);
    });

    it('does not change the board it was given', () => {
      const before = emptyBoard();

      add(before, { kind: 'note' }, 0, 0);

      expect(before).toEqual(emptyBoard());
    });

    it('refuses the same suspect or exhibit twice', () => {
      const board = twoCards();

      expect(add(board, { kind: 'suspect', refId: 3 }, 400, 400)).toBe(board);
    });

    it('accepts many notes, each with its own key', () => {
      let board = add(add(emptyBoard(), { kind: 'note' }, 0, 0), { kind: 'note' }, 0, 0);
      board = add(remove(board, 'note:1'), { kind: 'note' }, 0, 0);

      expect(board.cards.map((c) => c.key)).toEqual(['note:2', 'note:3']);
    });

    it('keeps a card dropped over the edge inside the board', () => {
      const card = add(emptyBoard(), { kind: 'note' }, 5000, -40).cards[0];

      expect(card).toMatchObject({ x: BOARD_WIDTH - CARD_SIZES.note.width, y: 0 });
    });

    it('stops at the card limit', () => {
      let board = emptyBoard();
      for (let i = 0; i < MAX_CARDS; i++) {
        board = add(board, { kind: 'note' }, 0, 0);
      }

      expect(add(board, { kind: 'note' }, 0, 0)).toBe(board);
    });
  });

  describe('clamp', () => {
    it('leaves a position inside the board alone, in whole pixels', () => {
      expect(clamp('suspect', 100.4, 200.6)).toEqual({ x: 100, y: 201 });
    });

    it('stops at each edge, according to the size of the card', () => {
      expect(clamp('evidence', -1, -1)).toEqual({ x: 0, y: 0 });
      expect(clamp('evidence', 9999, 9999)).toEqual({
        x: BOARD_WIDTH - CARD_SIZES.evidence.width,
        y: BOARD_HEIGHT - CARD_SIZES.evidence.height,
      });
    });

    it('turns a value that is not a number into 0', () => {
      expect(clamp('note', NaN, Infinity)).toEqual({ x: 0, y: 0 });
    });
  });

  describe('move', () => {
    it('moves one card and keeps it inside the board', () => {
      const board = move(twoCards(), FELIX, -50, 120);

      expect(board.cards[0]).toMatchObject({ x: 0, y: 120 });
      expect(board.cards[1]).toMatchObject({ x: 300, y: 200 });
    });

    it('does nothing for a card that is not on the board', () => {
      const board = twoCards();

      expect(move(board, 'note:9', 1, 1)).toBe(board);
    });
  });

  describe('remove', () => {
    it('removes the card and the strings tied to it', () => {
      const board = remove(connected(), FELIX);

      expect(board.cards.map((c) => c.key)).toEqual([E07]);
      expect(board.strings).toEqual([]);
    });

    it('does nothing for a card that is not on the board', () => {
      const board = twoCards();

      expect(remove(board, 'note:9')).toBe(board);
    });
  });

  describe('setText', () => {
    it('writes on a note and cuts a text that is too long', () => {
      const board = add(emptyBoard(), { kind: 'note' }, 0, 0);

      const written = setText(board, 'note:1', 'a'.repeat(MAX_NOTE_LENGTH + 5));

      expect(written.cards[0]).toMatchObject({ text: 'a'.repeat(MAX_NOTE_LENGTH) });
    });

    it('never cuts an emoji in half', () => {
      const board = add(emptyBoard(), { kind: 'note' }, 0, 0);

      const written = setText(board, 'note:1', 'a'.repeat(MAX_NOTE_LENGTH - 1) + '\u{1F50D}');

      expect(written.cards[0]).toMatchObject({ text: 'a'.repeat(MAX_NOTE_LENGTH - 1) });
    });

    it('does nothing on a suspect card', () => {
      const board = twoCards();

      expect(setText(board, FELIX, 'guilty?')).toBe(board);
    });
  });

  describe('connect', () => {
    it('ties a string of kind "question" with no label', () => {
      expect(connected().strings).toEqual([{ from: FELIX, to: E07, kind: 'question', label: '' }]);
    });

    it('allows one string per pair, whichever end is named first', () => {
      const board = connected();

      expect(connect(board, FELIX, E07)).toBe(board);
      expect(connect(board, E07, FELIX)).toBe(board);
    });

    it('refuses a card tied to itself or to a card that is not there', () => {
      const board = twoCards();

      expect(connect(board, FELIX, FELIX)).toBe(board);
      expect(connect(board, FELIX, 'note:1')).toBe(board);
      expect(connect(board, 'note:1', FELIX)).toBe(board);
    });

    it('stops at the string limit', () => {
      let board = emptyBoard();
      for (let i = 0; i < 20; i++) {
        board = add(board, { kind: 'note' }, 0, 0);
      }
      for (let a = 1; a <= 20; a++) {
        for (let b = a + 1; b <= 20; b++) {
          board = connect(board, `note:${a}`, `note:${b}`);
        }
      }

      expect(board.strings.length).toBe(MAX_STRINGS);
    });
  });

  describe('the strings', () => {
    it('setKind and setLabel change one string', () => {
      const board = setLabel(setKind(connected(), ID, 'conflict'), ID, 'was out');

      expect(board.strings[0]).toEqual({
        from: FELIX,
        to: E07,
        kind: 'conflict',
        label: 'was out',
      });
    });

    it('cuts a label that is too long', () => {
      const board = setLabel(connected(), ID, 'x'.repeat(MAX_LABEL_LENGTH + 1));

      expect(board.strings[0].label.length).toBe(MAX_LABEL_LENGTH);
    });

    it('disconnect deletes the string and keeps both cards', () => {
      const board = disconnect(connected(), ID);

      expect(board.strings).toEqual([]);
      expect(board.cards.length).toBe(2);
    });

    it('does nothing for an unknown string', () => {
      const board = connected();

      expect(setKind(board, 'x|y', 'supports')).toBe(board);
      expect(setLabel(board, 'x|y', 'hello')).toBe(board);
      expect(disconnect(board, 'x|y')).toBe(board);
    });
  });

  describe('trail', () => {
    it('reads a string as a sentence, with the exhibit code', () => {
      const board = setKind(connected(), ID, 'conflict');

      expect(trail(board, suspects, evidence)).toEqual([
        { id: ID, text: 'Felix – conflict – E07' },
      ]);
    });

    it('adds the label in brackets', () => {
      const board = setLabel(connected(), ID, '  at 23:10  ');

      expect(trail(board, suspects, evidence)[0].text).toBe('Felix – question – E07 (at 23:10)');
    });

    it('names a note by its first 30 characters on one line', () => {
      let board = add(twoCards(), { kind: 'note' }, 0, 0);
      board = setText(board, 'note:1', 'Who locked the door\nafter half past ten at night?');
      board = connect(board, 'note:1', FELIX);

      expect(trail(board, suspects, evidence)[0].text).toBe(
        'Who locked the door after half – question – Felix',
      );
    });

    it('names an empty note "Blank note"', () => {
      const board = connect(add(twoCards(), { kind: 'note' }, 0, 0), 'note:1', E07);

      expect(trail(board, suspects, evidence)[0].text).toBe('Blank note – question – E07');
    });

    it('is empty without strings', () => {
      expect(trail(twoCards(), suspects, evidence)).toEqual([]);
    });
  });

  describe('places on the board', () => {
    it('centre is the middle of a card', () => {
      expect(centre(twoCards().cards[0])).toEqual({
        x: 10 + CARD_SIZES.suspect.width / 2,
        y: 20 + CARD_SIZES.suspect.height / 2,
      });
    });

    it('cardAt finds the card under a point, the one on top when two overlap', () => {
      const board = add(twoCards(), { kind: 'note' }, 20, 30);

      expect(cardAt(board, 25, 35)?.key).toBe('note:1');
      expect(cardAt(board, 12, 22)?.key).toBe(FELIX);
      expect(cardAt(board, 900, 600)).toBeNull();
    });

    it('freeSpot never gives two cards the same place', () => {
      let board = emptyBoard();
      for (let i = 0; i < MAX_CARDS; i++) {
        const spot = freeSpot(board);
        board = add(board, { kind: 'note' }, spot.x, spot.y);
      }

      expect(board.cards.length).toBe(MAX_CARDS);
      expect(new Set(board.cards.map((c) => `${c.x},${c.y}`)).size).toBe(MAX_CARDS);
    });

    it('freeSpot cascades, and uses a place again once it is free', () => {
      const first = add(emptyBoard(), { kind: 'note' }, 24, 24);

      expect(freeSpot(first)).toEqual({ x: 56, y: 56 });
      expect(freeSpot(remove(first, 'note:1'))).toEqual({ x: 24, y: 24 });
    });

    it('drawnStrings goes from centre to centre', () => {
      expect(drawnStrings(connected().cards, connected().strings)).toEqual([
        { id: ID, kind: 'question', label: '', x1: 90, y1: 60, x2: 380, y2: 248 },
      ]);
    });

    it('drawnStrings leaves out a string whose card is not on the board', () => {
      const [felix] = connected().cards;

      expect(drawnStrings([felix], connected().strings)).toEqual([]);
    });
  });

  describe('parse (a saved board)', () => {
    const saved = (cards: unknown[], strings: unknown[] = []) =>
      JSON.stringify({ version: 1, cards, strings });

    it('gives back a board exactly as it was saved', () => {
      let board = add(connected(), { kind: 'note' }, 40, 50);
      board = setText(board, 'note:1', 'check the door');
      board = setLabel(setKind(board, ID, 'supports'), ID, 'maybe');

      expect(parse(JSON.stringify(board), known)).toEqual(board);
    });

    it.each([
      ['nothing stored', null],
      ['broken JSON', '{"version":1,'],
      ['a number', '42'],
      ['null', 'null'],
      ['an array', '[]'],
      ['another version', '{"version":2,"cards":[{"kind":"note","key":"note:1"}]}'],
      ['no version', '{"cards":[{"kind":"note","key":"note:1"}]}'],
      ['cards that are not a list', '{"version":1,"cards":{},"strings":5}'],
    ])('gives an empty board for %s', (_, raw) => {
      expect(parse(raw, known)).toEqual(emptyBoard());
    });

    it('drops unknown ids after a case edit, and their strings', () => {
      const edited: KnownIds = { suspectIds: new Set([3]), evidenceIds: new Set() };

      const board = parse(JSON.stringify(connected()), edited);

      expect(board.cards.map((c) => c.key)).toEqual([FELIX]);
      expect(board.strings).toEqual([]);
    });

    it('drops cards with a bad shape and repeated cards', () => {
      const raw = saved([
        null,
        'card',
        { kind: 'witness', refId: 3 },
        { kind: 'suspect', refId: '3' },
        { kind: 'note', key: 'suspect:3' },
        { kind: 'suspect', refId: 3, x: 1, y: 2 },
        { kind: 'suspect', refId: 3, x: 9, y: 9 },
      ]);

      expect(parse(raw, known).cards).toEqual([
        { key: FELIX, kind: 'suspect', refId: 3, x: 1, y: 2 },
      ]);
    });

    it('clamps positions and keeps a card whose position is unusable', () => {
      const raw = saved([
        { kind: 'suspect', refId: 3, x: 99999, y: -5 },
        { kind: 'note', key: 'note:1', text: 12, x: 'left', y: null },
      ]);

      expect(parse(raw, known).cards).toEqual([
        { key: FELIX, kind: 'suspect', refId: 3, x: BOARD_WIDTH - CARD_SIZES.suspect.width, y: 0 },
        { key: 'note:1', kind: 'note', text: '', x: 0, y: 0 },
      ]);
    });

    it('rebuilds the key of a case card instead of trusting it', () => {
      const raw = saved([{ kind: 'suspect', refId: 3, key: 'evidence:7' }]);

      expect(parse(raw, known).cards[0].key).toBe(FELIX);
    });

    it('drops broken strings and repairs a bad kind or label', () => {
      const cards = connected().cards;
      const raw = saved(cards, [
        null,
        { from: FELIX },
        { from: FELIX, to: FELIX },
        { from: FELIX, to: 'note:9' },
        { from: FELIX, to: E07, kind: 'guilty', label: 7 },
        { from: E07, to: FELIX, kind: 'conflict' },
      ]);

      expect(parse(raw, known).strings).toEqual([
        { from: FELIX, to: E07, kind: 'question', label: '' },
      ]);
    });
  });
});
