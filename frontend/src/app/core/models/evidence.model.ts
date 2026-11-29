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

// ---------- What `content` looks like, by type ----------
// The API sends `content` as plain JSON whose shape depends on `type`.
// readEvidenceContent() checks that shape at runtime, so a wrong or old item
// shows a fallback message instead of breaking the page.

export type Cell = string | number;

/** TABLE and RECORD: columns, rows, and an optional note under the table. */
export interface TableView {
  kind: 'table';
  columns: string[];
  rows: Cell[][];
  note: string | null;
}

export interface DocumentView {
  kind: 'document';
  text: string;
}

/** `imageUrl` may be null or missing: then only the caption is shown, never a broken image. */
export interface PhotoView {
  kind: 'photo';
  caption: string;
  imageUrl: string | null;
}

export type EvidenceView = TableView | DocumentView | PhotoView;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isCell = (value: unknown): value is Cell => typeof value === 'string' || typeof value === 'number';

/** Returns the typed view of an item's content, or null when the type or the shape is not usable. */
export function readEvidenceContent(evidence: Pick<Evidence, 'type' | 'content'>): EvidenceView | null {
  const content = evidence.content;
  if (!isRecord(content)) {
    return null;
  }
  switch (evidence.type) {
    case 'TABLE':
    case 'RECORD': {
      const { columns, rows, note } = content;
      const columnsOk = Array.isArray(columns) && columns.every((c) => typeof c === 'string');
      const rowsOk = Array.isArray(rows) && rows.every((r) => Array.isArray(r) && r.every(isCell));
      if (!columnsOk || !rowsOk) {
        return null;
      }
      return {
        kind: 'table',
        columns: columns as string[],
        rows: rows as Cell[][],
        note: typeof note === 'string' && note.trim() !== '' ? note : null,
      };
    }
    case 'DOCUMENT':
      return typeof content['text'] === 'string' ? { kind: 'document', text: content['text'] } : null;
    case 'PHOTO': {
      if (typeof content['caption'] !== 'string') {
        return null;
      }
      const url = content['imageUrl'];
      return { kind: 'photo', caption: content['caption'], imageUrl: typeof url === 'string' && url !== '' ? url : null };
    }
    default:
      return null;
  }
}
