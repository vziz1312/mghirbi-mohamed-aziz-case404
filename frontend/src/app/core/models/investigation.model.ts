import { Difficulty } from './case-file.model';

/** Answer of GET /api/cases/{id}/my-status. It never contains the solution. */
export interface MyStatus {
  attemptsUsed: number;
  attemptsLeft: number;
  solved: boolean;
  locked: boolean;
}

/** Attempts a player gets per case. Same number as MAX_ATTEMPTS in the backend AccusationService. */
export const MAX_ATTEMPTS = 3;

/**
 * Points for solving a case on the first attempt. Same numbers as Difficulty.basePoints()
 * in the backend: change both together. The server decides the real points.
 */
export const POINTS_BY_DIFFICULTY: Record<Difficulty, number> = {
  EASY: 10,
  MEDIUM: 20,
  HARD: 30,
};
