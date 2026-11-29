import { ACTIVITY_DAYS, ActivityDay } from '../models/profile.model';

/**
 * Pure helpers for the activity heatmap, so the component only draws what they return.
 * Everything works on UTC day strings (yyyy-MM-dd) and whole day numbers, never on local Dates:
 * the server counts UTC days, and a local Date would move a solve to the neighbouring day.
 */

/** Weeks (columns) in the grid. 53 x 7 = 371 squares: a bit more than the 365 days of data. */
export const HEAT_WEEKS = 53;

/** How strongly a day is coloured: 0 = nothing solved ... 4 = four or more. Maps to --heat-0..4. */
export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export interface HeatCell {
  /** UTC day, yyyy-MM-dd. */
  date: string;
  count: number;
  level: HeatLevel;
  /** True for the few days before the 365-day window: the server sent nothing for them, so they are not "0". */
  outside: boolean;
  /** Text for screen readers and tooltips, or null for an outside day. */
  label: string | null;
}

export interface HeatGrid {
  /** 53 columns of 7 rows (Monday first). A null is a day after today. */
  weeks: (HeatCell | null)[][];
  /** One entry per column: the month name where a new month starts, otherwise null. */
  months: (string | null)[];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MS_PER_DAY = 86_400_000;

/** 0 -> 0, 1 -> 1, 2 -> 2, 3 -> 3, 4 or more -> 4. */
export function heatLevel(count: number): HeatLevel {
  if (count <= 0) {
    return 0;
  }
  return Math.min(Math.floor(count), 4) as HeatLevel;
}

/** Today's date in UTC, the same calendar the server uses. */
export function utcToday(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** "2026-11-12" -> "12 Nov". Read from the text, so the time zone of the browser cannot change it. */
export function formatDay(date: string): string {
  const [, month, day] = date.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]}`;
}

/** "2026-11-12" -> "Nov 2026". Same idea: the text is read, never turned into a local Date. */
export function formatMonthYear(date: string): string {
  const [year, month] = date.split('-').map(Number);
  return `${MONTHS[month - 1]} ${year}`;
}

function dayNumber(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / MS_PER_DAY;
}

function dayText(dayNo: number): string {
  return new Date(dayNo * MS_PER_DAY).toISOString().slice(0, 10);
}

/** 0 = Monday ... 6 = Sunday. */
function weekdayOf(dayNo: number): number {
  return (new Date(dayNo * MS_PER_DAY).getUTCDay() + 6) % 7;
}

function labelFor(count: number, date: string): string {
  const day = formatDay(date);
  if (count === 0) {
    return `No case solved on ${day}`;
  }
  return `${count} ${count === 1 ? 'case' : 'cases'} solved on ${day}`;
}

/**
 * The 53 x 7 grid ending with the week that holds `today` (a UTC yyyy-MM-dd string).
 * `activity` is the server data: days it left out count as 0.
 */
export function buildHeatGrid(activity: ActivityDay[], today: string): HeatGrid {
  const counts = new Map(activity.map((a) => [a.date, a.count] as const));
  const todayNo = dayNumber(today);
  const windowStart = todayNo - (ACTIVITY_DAYS - 1);
  const lastWeekStart = todayNo - weekdayOf(todayNo);
  const firstWeekStart = lastWeekStart - (HEAT_WEEKS - 1) * 7;

  const weeks: (HeatCell | null)[][] = [];
  for (let week = 0; week < HEAT_WEEKS; week++) {
    const column: (HeatCell | null)[] = [];
    for (let row = 0; row < 7; row++) {
      const dayNo = firstWeekStart + week * 7 + row;
      if (dayNo > todayNo) {
        column.push(null);
        continue;
      }
      const date = dayText(dayNo);
      const outside = dayNo < windowStart;
      const count = outside ? 0 : (counts.get(date) ?? 0);
      column.push({ date, count, level: heatLevel(count), outside, label: outside ? null : labelFor(count, date) });
    }
    weeks.push(column);
  }
  return { weeks, months: monthLabels(weeks) };
}

/**
 * A month name above the first column of each new month. The very first column is only labelled when the
 * next column is in the same month, so two names never sit side by side.
 */
function monthLabels(weeks: (HeatCell | null)[][]): (string | null)[] {
  const monthOf = (column: (HeatCell | null)[]): number => Number((column[0] as HeatCell).date.slice(5, 7));
  return weeks.map((column, index) => {
    const month = monthOf(column);
    if (index === 0) {
      return weeks.length > 1 && monthOf(weeks[1]) === month ? MONTHS[month - 1] : null;
    }
    return monthOf(weeks[index - 1]) !== month ? MONTHS[month - 1] : null;
  });
}
