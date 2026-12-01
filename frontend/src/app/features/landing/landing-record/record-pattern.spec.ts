import { RECORD_COLUMNS, RECORD_ROWS, recordLevels } from './record-pattern';

describe('recordLevels', () => {
  it('gives 140 squares: 7 rows by 20 columns, as in the design', () => {
    expect(recordLevels().length).toBe(140);
    expect(RECORD_ROWS * RECORD_COLUMNS).toBe(140);
  });

  it('only uses levels 0 to 4', () => {
    expect(recordLevels().every((level) => [0, 1, 2, 3, 4].includes(level))).toBe(true);
  });

  it('has the same number of squares of each level as the design file (56, 27, 27, 17, 13)', () => {
    const counts = [0, 1, 2, 3, 4].map((level) => recordLevels().filter((l) => l === level).length);

    expect(counts).toEqual([56, 27, 27, 17, 13]);
  });

  it('starts and ends like the design: full red, faint, strong ... empty', () => {
    const levels = recordLevels();

    expect(levels.slice(0, 3)).toEqual([4, 1, 3]);
    expect(levels[139]).toBe(0);
  });

  it('is deterministic, and every call gives its own array', () => {
    const first = recordLevels();
    const second = recordLevels();

    expect(second).toEqual(first);
    first[0] = 0;
    expect(recordLevels()[0]).toBe(4);
  });

  it('turns a custom pattern into levels', () => {
    expect(recordLevels('01234')).toEqual([0, 1, 2, 3, 4]);
    expect(recordLevels('')).toEqual([]);
  });

  it('throws on anything that is not a digit from 0 to 4', () => {
    expect(() => recordLevels('0125')).toThrow();
    expect(() => recordLevels('01x')).toThrow();
    expect(() => recordLevels('0 1')).toThrow();
  });
});
