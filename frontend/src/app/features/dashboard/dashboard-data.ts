import { InjectionToken } from '@angular/core';
import { CaseFile } from '../../core/models/case-file.model';
import { ActivityDay } from '../../core/models/profile.model';
import { utcToday } from '../../core/utils/heatmap';

/**
 * "What time is it now?" as something Angular can inject. The app gets the real clock; a test provides
 * a fixed date instead, so its result does not depend on the day it runs.
 */
export const CLOCK = new InjectionToken<() => Date>('CLOCK', {
  providedIn: 'root',
  factory: () => () => new Date(),
});

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MS_PER_DAY = 86_400_000;

/** The day of the week where the user is (the browser's time zone): it greets them. */
export function weekdayName(now: Date): string {
  return WEEKDAYS[now.getDay()];
}

/**
 * Cases solved over the last 7 days, today included. These are UTC days, like the server's `activity`
 * and the heatmap. yyyy-MM-dd texts sort like dates, so they can be compared directly.
 */
export function solvedInLastSevenDays(activity: ActivityDay[], now: Date): number {
  const last = utcToday(now);
  const first = utcToday(new Date(now.getTime() - 6 * MS_PER_DAY));
  return activity
    .filter((day) => day.date >= first && day.date <= last)
    .reduce((sum, day) => sum + day.count, 0);
}

/**
 * The cases this person could play: playable, and not written by them.
 * `username` is null for a signed-out visitor.
 */
export function casesOpenToPlay(cases: CaseFile[], username: string | null): CaseFile[] {
  return cases.filter((c) => c.playable && (username === null || c.authorUsername !== username));
}

/**
 * The first cases (in code order) of `open` that are not solved yet.
 * It returns a new list: the shared list of CaseService is never reordered.
 */
export function firstUnsolved(
  open: CaseFile[],
  solvedIds: ReadonlySet<number>,
  limit = 3,
): CaseFile[] {
  return open
    .filter((c) => !solvedIds.has(c.id))
    .sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }))
    .slice(0, limit);
}
