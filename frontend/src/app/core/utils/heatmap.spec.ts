import { buildHeatGrid, formatDay, formatMonthYear, heatLevel, HeatCell, HEAT_WEEKS, utcToday } from './heatmap';

/** 2026-11-29 is a Sunday, so the last column is a full week (Mon 23 Nov ... Sun 29 Nov). */
const TODAY = '2026-11-29';

const cells = (grid: ReturnType<typeof buildHeatGrid>): HeatCell[] =>
  grid.weeks.flat().filter((c): c is HeatCell => c !== null);

describe('heatLevel', () => {
  it.each([
    [0, 0],
    [1, 1],
    [2, 2],
    [3, 3],
    [4, 4],
    [5, 4],
    [40, 4],
  ])('maps %i solved cases to level %i', (count, level) => {
    expect(heatLevel(count)).toBe(level);
  });

  it('never goes below level 0', () => {
    expect(heatLevel(-2)).toBe(0);
  });
});

describe('utcToday and formatDay', () => {
  it('utcToday() uses the UTC calendar, not the local one', () => {
    // 23:59 on 29 Nov in New York (UTC-5) is already 30 Nov in UTC
    expect(utcToday(new Date('2026-11-29T23:59:59-05:00'))).toBe('2026-11-30');
    expect(utcToday(new Date('2026-11-29T00:00:00Z'))).toBe('2026-11-29');
  });

  it('formatDay() reads the text and never shifts the day', () => {
    expect(formatDay('2026-11-12')).toBe('12 Nov');
    expect(formatDay('2026-01-05')).toBe('5 Jan');
  });

  it('formatMonthYear() gives the month and the year from the text', () => {
    expect(formatMonthYear('2026-11-12')).toBe('Nov 2026');
    expect(formatMonthYear('2025-12-01')).toBe('Dec 2025');
  });
});

describe('buildHeatGrid', () => {
  it('has 53 weeks of 7 rows, Monday first', () => {
    const grid = buildHeatGrid([], TODAY);

    expect(grid.weeks.length).toBe(HEAT_WEEKS);
    expect(grid.weeks.every((week) => week.length === 7)).toBe(true);
    expect(grid.months.length).toBe(HEAT_WEEKS);
    expect((grid.weeks[0][0] as HeatCell).date).toBe('2025-11-24');   // a Monday
    expect((grid.weeks[52][0] as HeatCell).date).toBe('2026-11-23');  // a Monday
  });

  it('ends with today in the last column', () => {
    const grid = buildHeatGrid([], TODAY);

    expect((grid.weeks[52][6] as HeatCell).date).toBe('2026-11-29');
  });

  it('draws nothing for the days after today', () => {
    const grid = buildHeatGrid([], '2026-11-26');   // a Thursday

    const last = grid.weeks[52];
    expect(last.slice(0, 4).every((c) => c !== null)).toBe(true);
    expect(last.slice(4)).toEqual([null, null, null]);
    expect((last[3] as HeatCell).date).toBe('2026-11-26');
  });

  it('marks the days before the 365-day window as outside, with no label and no level', () => {
    const grid = buildHeatGrid([], TODAY);

    // The window starts on Sun 30 Nov 2025: the six days before it in the first column are outside
    const first = grid.weeks[0] as HeatCell[];
    expect(first.slice(0, 6).every((c) => c.outside && c.label === null && c.level === 0)).toBe(true);
    expect(first[6].date).toBe('2025-11-30');
    expect(first[6].outside).toBe(false);
    expect(cells(grid).filter((c) => !c.outside).length).toBe(365);
  });

  it('puts the count, the level and the label on the right day', () => {
    const grid = buildHeatGrid([{ date: '2026-11-12', count: 3 }], TODAY);

    const cell = cells(grid).find((c) => c.date === '2026-11-12') as HeatCell;
    expect(cell.count).toBe(3);
    expect(cell.level).toBe(3);
    expect(cell.label).toBe('3 cases solved on 12 Nov');
  });

  it('says "1 case" in the singular', () => {
    const grid = buildHeatGrid([{ date: '2026-11-12', count: 1 }], TODAY);

    expect(cells(grid).find((c) => c.date === '2026-11-12')?.label).toBe('1 case solved on 12 Nov');
  });

  it('gives a day with no solve level 0 and a "No case" label', () => {
    const cell = cells(buildHeatGrid([], TODAY)).find((c) => c.date === '2026-11-29') as HeatCell;

    expect(cell.count).toBe(0);
    expect(cell.level).toBe(0);
    expect(cell.label).toBe('No case solved on 29 Nov');
  });

  it('caps the level at 4 but keeps the real count in the label', () => {
    const cell = cells(buildHeatGrid([{ date: '2026-11-12', count: 7 }], TODAY)).find((c) => c.date === '2026-11-12') as HeatCell;

    expect(cell.level).toBe(4);
    expect(cell.label).toBe('7 cases solved on 12 Nov');
  });

  it('ignores activity that falls outside the grid', () => {
    const grid = buildHeatGrid([{ date: '2020-01-01', count: 5 }, { date: '2027-01-01', count: 5 }], TODAY);

    expect(cells(grid).every((c) => c.count === 0)).toBe(true);
  });

  it('does not colour an outside day even if the server sent data for it', () => {
    const grid = buildHeatGrid([{ date: '2025-11-25', count: 2 }], TODAY);

    const cell = cells(grid).find((c) => c.date === '2025-11-25') as HeatCell;
    expect(cell.outside).toBe(true);
    expect(cell.level).toBe(0);
  });

  it('names a month above the column where it starts, and never two names side by side', () => {
    const { months } = buildHeatGrid([], TODAY);

    expect(months[0]).toBeNull();     // 24 Nov 2025 column: the next column is already December
    expect(months[1]).toBe('Dec');    // Monday 1 Dec 2025
    expect(months.filter((m) => m !== null).length).toBe(12);
    for (let i = 1; i < months.length; i++) {
      expect(months[i] !== null && months[i - 1] !== null).toBe(false);
    }
  });
});
