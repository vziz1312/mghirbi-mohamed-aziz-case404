import { Difficulty } from './case-file.model';

/** Answer of GET /api/cases/{id}/my-status. It never contains the solution. */
export interface MyStatus {
  attemptsUsed: number;
  attemptsLeft: number;
  solved: boolean;
  locked: boolean;
  /** Points the user earned. null unless the user solved the case. */
  pointsEarned: number | null;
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

/** What the player sends to POST /api/cases/{id}/accuse. */
export interface AccusationRequest {
  suspectId: number;
  evidenceIds: number[];
}

/** A wrong answer carries nothing else: the server never says which part was wrong. */
export interface WrongAccusation {
  correct: false;
  attemptsLeft: number;
}

/** A right answer. Only here do the explanation and the key evidence exist. */
export interface RightAccusation {
  correct: true;
  attemptsLeft: number;
  attemptsUsed: number;
  pointsEarned: number;
  explanation: string;
  keyEvidenceIds: number[];
}

/** Check `result.correct` and TypeScript knows which of the two shapes it is holding. */
export type AccusationResult = WrongAccusation | RightAccusation;

/**
 * The verdict of a case the user solved: answer of GET /api/cases/{id}/my-solution, and the part
 * of a right accusation the verdict panel shows. Kept in memory only, never stored or logged.
 */
export type MySolution = Pick<RightAccusation, 'pointsEarned' | 'attemptsUsed' | 'explanation' | 'keyEvidenceIds'>;

/** Wrong contradiction flags a player gets per case. Same number as MAX_WRONG_FLAGS in the backend ContradictionFlagService. */
export const MAX_WRONG_FLAGS = 5;

/** What the player sends to POST /api/cases/{id}/flag: one statement and the evidence that contradicts it. */
export interface FlagRequest {
  statementId: number;
  evidenceId: number;
}

/** Answer of POST /api/cases/{id}/flag. Right or wrong, it holds only these two fields: no explanation, no real pair. */
export interface FlagResult {
  correct: boolean;
  wrongFlagsLeft: number;
}

/** One contradiction the player found. */
export interface FoundContradiction {
  statementId: number;
  evidenceId: number;
}

/** Answer of GET /api/cases/{id}/my-flags: only the CORRECT flags of the user, never the wrong ones. */
export interface MyFlags {
  found: FoundContradiction[];
  wrongFlagsLeft: number;
}

/** Share of the base points kept on attempt 1, 2 and 3. Same as the backend AccusationService. */
const ATTEMPT_SHARE = [1, 0.75, 0.5];

/**
 * Points a correct answer would earn on the NEXT attempt, given how many were already used.
 * Rounded like the backend (Math.round of base x share). Display only: the server decides.
 */
export function pointsIfRight(difficulty: Difficulty, attemptsUsed: number): number {
  const index = Math.min(Math.max(attemptsUsed, 0), ATTEMPT_SHARE.length - 1);
  return Math.round(POINTS_BY_DIFFICULTY[difficulty] * ATTEMPT_SHARE[index]);
}
