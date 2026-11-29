export type CaseStatus = 'OPEN' | 'IN_PROGRESS' | 'CLOSED';
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';

export const CASE_STATUSES: CaseStatus[] = ['OPEN', 'IN_PROGRESS', 'CLOSED'];
export const DIFFICULTIES: Difficulty[] = ['EASY', 'MEDIUM', 'HARD'];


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
}

/** What we send to create or update a case. The author is never sent: the server takes it from the token. */
export type CaseInput = Omit<CaseFile, 'id' | 'suspectCount' | 'evidenceCount' | 'authorUsername'>;
