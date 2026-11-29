/** How the content of an evidence item is displayed. Same values as the backend EvidenceType. */
export type EvidenceType = 'DOCUMENT' | 'TABLE' | 'PHOTO' | 'RECORD';

export interface Evidence {
  id: number;
  caseId: number;
  /** Exhibit tag such as "E01" */
  code: string;
  name: string;
  description: string | null;
  forensicFindings: string | null;
  /** Null for old items. */
  type: EvidenceType | null;
  /** What the player reads in the investigation. Its shape depends on `type`. */
  content: unknown;
}

/** Read-only fields (type, content) are not sent by the forms. */
export type EvidenceInput = Omit<Evidence, 'id' | 'type' | 'content'>;
