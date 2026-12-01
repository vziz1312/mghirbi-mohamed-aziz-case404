import { ConnectResult, MAX_LINKS, MAX_PINS, PinResult } from '../models/board.model';

/**
 * The short sentences the board says out loud (the live region) and shows under its heading.
 * Pure functions: the page turns the result code of BoardService into text with them.
 */

/** What happened when a Pin button was pressed ('unpinned' is the second press). */
export function pinMessage(result: 'unpinned' | PinResult, label: string): string {
  switch (result) {
    case 'pinned':
      return `Pinned: ${label}.`;
    case 'unpinned':
      return `Unpinned: ${label}.`;
    case 'already-pinned':
      return `Already pinned: ${label}.`;
    case 'limit-reached':
      return `The board is full: ${MAX_PINS} pins at most. Unpin something first.`;
    case 'unknown-item':
      return 'That item is no longer part of this case.';
    default:
      return 'The board is not open.';
  }
}

export function connectMessage(result: ConnectResult, fromLabel: string, toLabel: string): string {
  switch (result) {
    case 'connected':
      return `Connected: ${fromLabel} with ${toLabel}.`;
    case 'already-connected':
      return `Already connected: ${fromLabel} with ${toLabel}.`;
    case 'same-pin':
      return 'Choose two different pins.';
    case 'not-pinned':
      return 'Both items must be pinned first.';
    case 'limit-reached':
      return `The board has the most connections it can hold: ${MAX_LINKS}. Disconnect one first.`;
    default:
      return 'The board is not open.';
  }
}

export function disconnectMessage(fromLabel: string, toLabel: string): string {
  return `Disconnected: ${fromLabel} from ${toLabel}.`;
}

/** A note was moved (arrow keys or dragging). The numbers are the share of the free travel, rounded. */
export function moveMessage(label: string, x: number, y: number): string {
  return `Moved ${label} to ${Math.round(x)}% across, ${Math.round(y)}% down.`;
}

/** An arrow key was pressed but the note is already against that edge. */
export function edgeMessage(edge: 'left' | 'right' | 'top' | 'bottom'): string {
  return `At the ${edge} edge of the board.`;
}

/** The player pressed "Connect to…": what to do next. */
export function connectPromptMessage(): string {
  return 'Choose the second note, Escape to cancel.';
}

/** The player pressed Escape while choosing the second note. */
export function connectCancelledMessage(): string {
  return 'Connection cancelled.';
}
