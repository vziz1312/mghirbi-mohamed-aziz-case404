import { TestBed } from '@angular/core/testing';
import { CaseFile } from '../../core/models/case-file.model';
import {
  CLOCK,
  casesOpenToPlay,
  firstUnsolved,
  solvedInLastSevenDays,
  weekdayName,
} from './dashboard-data';

const made = (id: number, overrides: Partial<CaseFile> = {}): CaseFile => ({
  id,
  code: `00${id}`,
  title: `Case ${id}`,
  category: 'Homicide',
  difficulty: 'EASY',
  status: 'OPEN',
  location: 'Paris',
  incidentDate: '2026-10-30',
  victimName: 'A. Moreau',
  description: null,
  suspectCount: 2,
  evidenceCount: 2,
  authorUsername: null,
  playable: true,
  ...overrides,
});

describe('dashboard data', () => {
  it('CLOCK can be replaced by a fixed date', () => {
    const fixed = new Date('2026-12-03T12:00:00Z');
    TestBed.configureTestingModule({ providers: [{ provide: CLOCK, useValue: () => fixed }] });

    expect(TestBed.inject(CLOCK)()).toBe(fixed);
  });

  it('names the local day of the week', () => {
    // new Date(year, month from 0, day, hour) is a local time, so this holds in every time zone
    expect(weekdayName(new Date(2026, 11, 3, 12))).toBe('Thursday');
    expect(weekdayName(new Date(2026, 11, 6, 12))).toBe('Sunday');
  });

  it('adds up today and the six UTC days before it, nothing older or later', () => {
    const activity = [
      { date: '2026-11-26', count: 100 }, // 7 days before today: outside
      { date: '2026-11-27', count: 1 }, // first day of the window
      { date: '2026-12-03', count: 2 }, // today
      { date: '2026-12-04', count: 100 }, // after today: outside
    ];

    expect(solvedInLastSevenDays(activity, new Date('2026-12-03T23:59:00Z'))).toBe(3);
  });

  it('counts 0 for a user with no activity', () => {
    expect(solvedInLastSevenDays([], new Date('2026-12-03T12:00:00Z'))).toBe(0);
  });

  it('keeps only playable cases written by someone else', () => {
    const cases = [
      made(1),
      made(2, { playable: false }),
      made(3, { authorUsername: 'sara' }),
      made(4, { authorUsername: 'amine' }),
    ];

    expect(casesOpenToPlay(cases, 'sara').map((c) => c.id)).toEqual([1, 4]);
    expect(casesOpenToPlay(cases, null).map((c) => c.id)).toEqual([1, 3, 4]);
  });

  it('gives the first three unsolved cases in code order and leaves the list as it was', () => {
    const open = [made(5), made(2), made(4), made(1), made(3)];

    expect(firstUnsolved(open, new Set([2])).map((c) => c.id)).toEqual([1, 3, 4]);
    expect(open.map((c) => c.id)).toEqual([5, 2, 4, 1, 3]);
  });

  it('gives nothing when everything is solved', () => {
    expect(firstUnsolved([made(1)], new Set([1]))).toEqual([]);
  });
});
