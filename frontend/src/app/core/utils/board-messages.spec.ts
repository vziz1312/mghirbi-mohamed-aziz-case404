import { ConnectResult, MAX_LINKS, MAX_PINS, PinResult } from '../models/board.model';
import {
  connectCancelledMessage,
  connectMessage,
  connectPromptMessage,
  disconnectMessage,
  edgeMessage,
  moveMessage,
  pinMessage,
} from './board-messages';

describe('board messages', () => {
  it.each([
    ['pinned', 'Pinned: E02 · Phone records.'],
    ['unpinned', 'Unpinned: E02 · Phone records.'],
    ['already-pinned', 'Already pinned: E02 · Phone records.'],
  ] as const)('pin result "%s" names the pin', (result, text) => {
    expect(pinMessage(result, 'E02 · Phone records')).toBe(text);
  });

  it('says how many pins fit when the board is full', () => {
    expect(pinMessage('limit-reached', 'x')).toContain(`${MAX_PINS} pins`);
  });

  it.each(['unknown-item', 'board-closed'] as PinResult[])('pin result "%s" has a sentence of its own, without the label', (result) => {
    const text = pinMessage(result, 'SECRET LABEL');

    expect(text).not.toContain('SECRET LABEL');
    expect(text.length).toBeGreaterThan(10);
  });

  it('a made connection names both ends, in the order they were chosen', () => {
    expect(connectMessage('connected', 'A', 'B')).toBe('Connected: A with B.');
    expect(connectMessage('already-connected', 'A', 'B')).toBe('Already connected: A with B.');
  });

  it('every refusal of connect() has its own plain sentence', () => {
    const refusals: ConnectResult[] = ['same-pin', 'not-pinned', 'limit-reached', 'board-closed'];

    const texts = refusals.map((r) => connectMessage(r, 'A', 'B'));

    expect(new Set(texts).size).toBe(refusals.length);
    expect(connectMessage('same-pin', 'A', 'B')).toBe('Choose two different pins.');
    expect(connectMessage('limit-reached', 'A', 'B')).toContain(`${MAX_LINKS}`);
  });

  it('a disconnection names both ends', () => {
    expect(disconnectMessage('A', 'B')).toBe('Disconnected: A from B.');
  });

  it('a move says which note went where, in whole percent', () => {
    expect(moveMessage('E01 · Studio door log', 34, 50)).toBe('Moved E01 · Studio door log to 34% across, 50% down.');
    expect(moveMessage('A', 33.6, 0.4)).toBe('Moved A to 34% across, 0% down.');
  });

  it.each(['left', 'right', 'top', 'bottom'] as const)('a blocked move says which edge the note is against: %s', (edge) => {
    expect(edgeMessage(edge)).toBe(`At the ${edge} edge of the board.`);
  });

  it('after "Connect to…" it says what to do, and how to give up', () => {
    expect(connectPromptMessage()).toBe('Choose the second note, Escape to cancel.');
    expect(connectCancelledMessage()).toBe('Connection cancelled.');
  });
});
