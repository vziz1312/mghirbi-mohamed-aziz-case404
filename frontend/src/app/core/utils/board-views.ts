import { BoardData, PinRef, linkKey, refKey } from '../models/board.model';
import { Evidence } from '../models/evidence.model';
import { Suspect } from '../models/suspect.model';

/** A pin with the words to show. `label` is always plain text: the template prints it with {{ }}, never as HTML. */
export interface PinView {
  key: string;
  ref: PinRef;
  /** "Statement" or "Evidence", for the tag and for screen readers. */
  kindLabel: string;
  label: string;
  note: string;
}

export interface LinkView {
  key: string;
  a: PinView;
  b: PinView;
}

export interface BoardView {
  pins: PinView[];
  links: LinkView[];
}

/**
 * Puts words on the stored ids, using only the suspects and the evidence the page already loaded.
 * A pin whose item is not in the lists any more (they were reloaded) still gets a neutral label
 * instead of disappearing: the board is only cleaned when it is opened (see parseBoard).
 */
export function boardView(data: BoardData, suspects: readonly Suspect[], evidence: readonly Evidence[]): BoardView {
  const sentences = new Map(
    suspects.flatMap((s) => s.statements.map((st) => [st.id, `${s.name}: "${st.text}"`] as const)),
  );
  const exhibits = new Map(evidence.map((e) => [e.id, `${e.code} · ${e.name}`] as const));

  const pins: PinView[] = data.pins.map((pin) => ({
    key: refKey(pin),
    ref: { kind: pin.kind, id: pin.id },
    kindLabel: pin.kind === 'statement' ? 'Statement' : 'Evidence',
    label:
      (pin.kind === 'statement' ? sentences.get(pin.id) : exhibits.get(pin.id)) ??
      (pin.kind === 'statement' ? 'Statement no longer on file' : 'Evidence no longer on file'),
    note: pin.note,
  }));

  const byKey = new Map(pins.map((p) => [p.key, p]));
  const links: LinkView[] = [];
  for (const link of data.links) {
    const a = byKey.get(refKey(link.a));
    const b = byKey.get(refKey(link.b));
    if (a !== undefined && b !== undefined) {
      links.push({ key: linkKey(link.a, link.b), a, b });
    }
  }
  return { pins, links };
}
