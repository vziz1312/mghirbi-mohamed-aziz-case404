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
  /** Where the note sits on the wall, 0 to 100 (see Pin.x). */
  x: number;
  y: number;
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
 * Returns a function that names a pin in words, using only the suspects and the evidence the page
 * already loaded. An item that is not in the lists any more (they were reloaded) gets a neutral label
 * instead of disappearing: the board is only cleaned when it is opened (see parseBoard).
 */
export function labeller(suspects: readonly Suspect[], evidence: readonly Evidence[]): (ref: PinRef) => string {
  const sentences = new Map(
    suspects.flatMap((s) => s.statements.map((st) => [st.id, `${s.name}: "${st.text}"`] as const)),
  );
  const exhibits = new Map(evidence.map((e) => [e.id, `${e.code} · ${e.name}`] as const));
  return (ref) =>
    (ref.kind === 'statement' ? sentences.get(ref.id) : exhibits.get(ref.id)) ??
    (ref.kind === 'statement' ? 'Statement no longer on file' : 'Evidence no longer on file');
}

/** The words for one pin, e.g. for a message. */
export function pinLabel(ref: PinRef, suspects: readonly Suspect[], evidence: readonly Evidence[]): string {
  return labeller(suspects, evidence)(ref);
}

/** Puts words on the stored ids (see labeller). */
export function boardView(data: BoardData, suspects: readonly Suspect[], evidence: readonly Evidence[]): BoardView {
  const name = labeller(suspects, evidence);

  const pins: PinView[] = data.pins.map((pin) => ({
    key: refKey(pin),
    ref: { kind: pin.kind, id: pin.id },
    kindLabel: pin.kind === 'statement' ? 'Statement' : 'Evidence',
    label: name(pin),
    note: pin.note,
    x: pin.x,
    y: pin.y,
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
