/** One sentence of a suspect's testimony. */
export interface Statement {
  id: number;
  position: number;
  text: string;
}

export interface Suspect {
  id: number;
  caseId: number;
  name: string;
  role: string;
  age: number | null;
  connection: string | null;
  description: string | null;
  statement: string | null;
  /** The testimony split into sentences. Read-only: the forms do not send it. */
  statements: Statement[];
}

export type SuspectInput = Omit<Suspect, 'id' | 'statements'>;
