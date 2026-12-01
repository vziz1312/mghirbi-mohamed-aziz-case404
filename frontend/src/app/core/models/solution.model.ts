/**
 * The author's view of the solution of a case (GET /api/cases/:id/solution). Only the author or an
 * ADMIN can ever receive it: the solution is hidden from everybody else.
 * While nothing is saved, culpritSuspectId and explanation are null and keyEvidenceIds is empty.
 */
export interface Solution {
  culpritSuspectId: number | null;
  keyEvidenceIds: number[];
  explanation: string | null;
  /** True when nothing is missing: players can accuse. */
  playable: boolean;
  /** What is still missing before the case is playable, ready to display. Empty when playable. */
  missing: string[];
}

/** Body of PUT /api/cases/:id/solution. The server checks that every id belongs to this case. */
export interface SolutionInput {
  culpritSuspectId: number;
  keyEvidenceIds: number[];
  explanation: string;
}
