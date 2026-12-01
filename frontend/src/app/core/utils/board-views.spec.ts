import { BoardData } from '../models/board.model';
import { Evidence } from '../models/evidence.model';
import { Suspect } from '../models/suspect.model';
import { boardView, labeller, pinLabel } from './board-views';

const suspect = (id: number, name: string, sentences: [number, string][]): Suspect => ({
  id, caseId: 7, name, role: 'Witness', age: null, connection: null, description: null, statement: null,
  statements: sentences.map(([sid, text], position) => ({ id: sid, position, text })),
});
const exhibit = (id: number, code: string, name: string): Evidence => ({
  id, caseId: 7, code, name, description: null, forensicFindings: 'SECRET FORENSIC NOTE', type: null, content: null,
});

const suspects = [suspect(3, 'Elena Vale', [[30, 'I left at 21:30.'], [31, 'I never had a key.']])];
const evidence = [exhibit(10, 'E01', 'Studio door log'), exhibit(11, 'E02', 'Phone records')];

const S = (id: number) => ({ kind: 'statement', id }) as const;
const E = (id: number) => ({ kind: 'evidence', id }) as const;

describe('pinLabel and labeller', () => {
  it('names a statement with its suspect and an evidence item with its code and name', () => {
    expect(pinLabel(S(31), suspects, evidence)).toBe('Elena Vale: "I never had a key."');
    expect(pinLabel(E(10), suspects, evidence)).toBe('E01 · Studio door log');
  });

  it('a statement id is not looked up among the evidence', () => {
    // 11 is an evidence id; as a statement it does not exist
    expect(pinLabel(S(11), suspects, evidence)).toBe('Statement no longer on file');
    expect(pinLabel(E(30), suspects, evidence)).toBe('Evidence no longer on file');
  });

  it('one labeller names many pins, and gives the same words as boardView', () => {
    const name = labeller(suspects, evidence);
    const data: BoardData = { version: 2, pins: [{ ...S(30), note: '', x: 0, y: 0 }, { ...E(11), note: '', x: 0, y: 0 }], links: [] };

    expect([name(S(30)), name(E(11))]).toEqual(boardView(data, suspects, evidence).pins.map((p) => p.label));
  });
});

describe('boardView', () => {
  it('puts the suspect and the sentence on a statement pin, and the code and name on an evidence pin', () => {
    const data: BoardData = { version: 2, pins: [{ ...S(30), note: 'check', x: 0, y: 0 }, { ...E(11), note: '', x: 0, y: 0 }], links: [] };

    const view = boardView(data, suspects, evidence);

    expect(view.pins.map((p) => [p.key, p.kindLabel, p.label, p.note])).toEqual([
      ['statement:30', 'Statement', 'Elena Vale: "I left at 21:30."', 'check'],
      ['evidence:11', 'Evidence', 'E02 · Phone records', ''],
    ]);
  });

  it('keeps the order of the pins', () => {
    const data: BoardData = { version: 2, pins: [{ ...E(11), note: '', x: 0, y: 0 }, { ...S(30), note: '', x: 0, y: 0 }, { ...E(10), note: '', x: 0, y: 0 }], links: [] };

    expect(boardView(data, suspects, evidence).pins.map((p) => p.key)).toEqual(['evidence:11', 'statement:30', 'evidence:10']);
  });

  it('gives a connection both of its pins, so the page can print both labels', () => {
    const data: BoardData = {
      version: 2,
      pins: [{ ...S(30), note: '', x: 0, y: 0 }, { ...E(11), note: '', x: 0, y: 0 }],
      links: [{ a: S(30), b: E(11) }],
    };

    const [link] = boardView(data, suspects, evidence).links;

    expect(link.a.label).toBe('Elena Vale: "I left at 21:30."');
    expect(link.b.label).toBe('E02 · Phone records');
  });

  it('a connection has one key whichever end was clicked first', () => {
    const pins = [{ ...S(30), note: '', x: 0, y: 0 }, { ...E(11), note: '', x: 0, y: 0 }];
    const one = boardView({ version: 2, pins, links: [{ a: S(30), b: E(11) }] }, suspects, evidence);
    const other = boardView({ version: 2, pins, links: [{ a: E(11), b: S(30) }] }, suspects, evidence);

    expect(one.links[0].key).toBe(other.links[0].key);
  });

  it('an item that is not in the lists any more keeps a neutral label instead of vanishing', () => {
    const data: BoardData = { version: 2, pins: [{ ...S(99), note: 'old', x: 0, y: 0 }, { ...E(77), note: '', x: 0, y: 0 }], links: [] };

    const view = boardView(data, suspects, evidence);

    expect(view.pins.map((p) => p.label)).toEqual(['Statement no longer on file', 'Evidence no longer on file']);
    expect(view.pins[0].note).toBe('old');
  });

  it('drops a connection whose pin is missing from the board', () => {
    const data: BoardData = { version: 2, pins: [{ ...S(30), note: '', x: 0, y: 0 }], links: [{ a: S(30), b: E(11) }] };

    expect(boardView(data, suspects, evidence).links).toEqual([]);
  });

  it('shows only what the page already has: the evidence text never reaches a label', () => {
    const data: BoardData = { version: 2, pins: [{ ...E(10), note: '', x: 0, y: 0 }], links: [] };

    const json = JSON.stringify(boardView(data, suspects, evidence));

    expect(json).not.toContain('SECRET FORENSIC NOTE');
  });

  it('keeps markup in a sentence as plain text in the label', () => {
    const odd = [suspect(3, 'Elena Vale', [[30, '<b>bold</b> & <script>x</script>']])];
    const data: BoardData = { version: 2, pins: [{ ...S(30), note: '', x: 0, y: 0 }], links: [] };

    expect(boardView(data, odd, evidence).pins[0].label).toBe('Elena Vale: "<b>bold</b> & <script>x</script>"');
  });
});
