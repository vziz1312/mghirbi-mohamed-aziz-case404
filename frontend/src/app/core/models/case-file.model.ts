export type CaseStatus = 'OPEN' | 'IN_PROGRESS' | 'CLOSED';
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';

export const CASE_STATUSES: CaseStatus[] = ['OPEN', 'IN_PROGRESS', 'CLOSED'];
export const DIFFICULTIES: Difficulty[] = ['EASY', 'MEDIUM', 'HARD'];

/**
 * What a case needs to be playable, besides a saved solution. Same numbers as MIN_SUSPECTS and
 * MIN_EVIDENCE in the backend PlayableRule: change both together. The server decides the real flag.
 */
export const MIN_SUSPECTS = 2;
export const MIN_EVIDENCE = 2;


export interface CaseFile {
  id: number;
  code: string;
  title: string;
  category: string;
  difficulty: Difficulty;
  status: CaseStatus;
  location: string;
  incidentDate: string;
  victimName: string;
  description: string | null;
  suspectCount: number;
  evidenceCount: number;
  /** Username of the author, or null for the cases written by the CASE/404 team. */
  authorUsername: string | null;
  /**
   * True when players can accuse: the case has a solution, at least 2 suspects and 2 evidence items.
   * Computed by the server (PlayableRule). A case that is not playable is a "draft".
   */
  playable: boolean;
}

/** What we send to create or update a case. The author is never sent: the server takes it from the token. */
export type CaseInput = Omit<CaseFile, 'id' | 'suspectCount' | 'evidenceCount' | 'authorUsername' | 'playable'>;
