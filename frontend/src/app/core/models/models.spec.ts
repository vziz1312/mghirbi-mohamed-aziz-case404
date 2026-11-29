import { readEvidenceContent } from './evidence.model';
import { pointsIfRight } from './investigation.model';

describe('pointsIfRight', () => {
  // EASY 10, MEDIUM 20, HARD 30; 100% / 75% / 50%, rounded like the backend.
  it.each([
    ['EASY', 0, 10], ['EASY', 1, 8], ['EASY', 2, 5],
    ['MEDIUM', 0, 20], ['MEDIUM', 1, 15], ['MEDIUM', 2, 10],
    ['HARD', 0, 30], ['HARD', 1, 23], ['HARD', 2, 15],
  ] as const)('%s with %i attempts used is worth %i points', (difficulty, used, points) => {
    expect(pointsIfRight(difficulty, used)).toBe(points);
  });

  it('never goes below the third-attempt share, whatever the count', () => {
    expect(pointsIfRight('HARD', 7)).toBe(15);
    expect(pointsIfRight('HARD', -1)).toBe(30);
  });
});

describe('readEvidenceContent', () => {
  it('reads a TABLE and a RECORD as a table, with the note when there is one', () => {
    const content = { columns: ['time', 'event'], rows: [['22:05', 'exit'], [2, 'entry']], note: 'Tag #2 is Elena Vale.' };

    for (const type of ['TABLE', 'RECORD'] as const) {
      expect(readEvidenceContent({ type, content })).toEqual({
        kind: 'table', columns: ['time', 'event'], rows: [['22:05', 'exit'], [2, 'entry']], note: 'Tag #2 is Elena Vale.',
      });
    }
  });

  it('a table without a note has note = null', () => {
    const view = readEvidenceContent({ type: 'TABLE', content: { columns: ['a'], rows: [['1']] } });
    expect(view).toMatchObject({ kind: 'table', note: null });
  });

  it('reads a DOCUMENT as text', () => {
    expect(readEvidenceContent({ type: 'DOCUMENT', content: { text: 'Cracked flash unit.' } }))
      .toEqual({ kind: 'document', text: 'Cracked flash unit.' });
  });

  it('reads a PHOTO caption and treats a missing or null imageUrl as no image', () => {
    expect(readEvidenceContent({ type: 'PHOTO', content: { caption: 'A pale coat.' } }))
      .toEqual({ kind: 'photo', caption: 'A pale coat.', imageUrl: null });
    expect(readEvidenceContent({ type: 'PHOTO', content: { caption: 'A pale coat.', imageUrl: null } }))
      .toMatchObject({ imageUrl: null });
    expect(readEvidenceContent({ type: 'PHOTO', content: { caption: 'A pale coat.', imageUrl: '/img/a.jpg' } }))
      .toMatchObject({ imageUrl: '/img/a.jpg' });
  });

  it.each([
    ['no type', null, { text: 'x' }],
    ['no content', 'DOCUMENT', null],
    ['content that is a string', 'DOCUMENT', 'x'],
    ['a table without rows', 'TABLE', { columns: ['a'] }],
    ['a table with a ragged cell', 'TABLE', { columns: ['a'], rows: [[{ x: 1 }]] }],
    ['a document without text', 'DOCUMENT', { caption: 'x' }],
    ['a photo without caption', 'PHOTO', {}],
  ] as const)('returns null for %s', (_label, type, content) => {
    expect(readEvidenceContent({ type, content })).toBeNull();
  });
});
