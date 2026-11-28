export interface Evidence {
  id: number;
  caseId: number;
  /** Exhibit tag such as "E01" */
  code: string;
  name: string;
  description: string | null;
  forensicFindings: string | null;
}

export type EvidenceInput = Omit<Evidence, 'id'>;
