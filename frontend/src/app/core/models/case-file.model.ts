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
}

/** What we send to create or update a case. */
export type CaseInput = Omit<CaseFile, 'id' | 'suspectCount' | 'evidenceCount'>;
