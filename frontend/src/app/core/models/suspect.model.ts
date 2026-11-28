export interface Suspect {
  id: number;
  caseId: number;
  name: string;
  role: string;
  age: number | null;
  connection: string | null;
  description: string | null;
  statement: string | null;
}

export type SuspectInput = Omit<Suspect, 'id'>;
