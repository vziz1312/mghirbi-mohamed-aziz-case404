/**
 * One contradiction: this evidence item contradicts this sentence of a suspect's testimony.
 * Only ids travel: the stored explanation never leaves the server.
 */
export interface ContradictionPair {
  statementId: number;
  evidenceId: number;
}

/**
 * The author's list of contradictions for one case. It is both the answer of
 * GET /api/cases/:id/contradictions and the body of PUT on the same path, which replaces
 * the whole list (an empty list removes every pair). Only the author or an ADMIN can use it.
 */
export interface Contradictions {
  contradictions: ContradictionPair[];
}
