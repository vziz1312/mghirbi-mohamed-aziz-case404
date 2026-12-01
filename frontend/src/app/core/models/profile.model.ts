import { Difficulty } from './case-file.model';

/** One case the user solved, with the points of that solve. */
export interface SolvedCase {
  caseId: number;
  title: string;
  difficulty: Difficulty;
  pointsEarned: number;
  /** UTC instant, ISO 8601 (for example 2026-11-12T20:00:00Z). */
  solvedAt: string;
}

/** One heatmap day: how many cases were solved on this UTC day. Days with 0 are not sent. */
export interface ActivityDay {
  /** UTC day, yyyy-MM-dd. Kept as text: never turn it into a local Date, that would shift the day. */
  date: string;
  count: number;
}

/** Answer of GET /api/users/me/profile. It never holds the email or any solution data. */
export interface Profile {
  username: string;
  /** Optional name shown instead of the username. Left out by the server when there is none. */
  displayName?: string | null;
  /** Key of a preset glyph (see avatar.ts). Left out when there is none: the initial is shown. */
  avatar?: string | null;
  totalPoints: number;
  solvedCount: number;
  createdCount: number;
  /** Most recent first. */
  solved: SolvedCase[];
  /** Oldest first. Only the last 365 UTC days. */
  activity: ActivityDay[];
}

/** Days covered by `Profile.activity`. Same number as ACTIVITY_DAYS in the backend ProfileService. */
export const ACTIVITY_DAYS = 365;
