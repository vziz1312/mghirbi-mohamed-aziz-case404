import { MAX_PINS } from '../models/board.model';
import { clampPos, defaultSlot, isCoord, nextFreeSlot, Position } from './board-layout';

describe('board layout', () => {
  describe('isCoord', () => {
    it.each([0, 50, 100, -3, 12.5, 1e9])('%s is a position number', (value) => {
      expect(isCoord(value)).toBe(true);
    });

    it.each([NaN, Infinity, -Infinity, '30', null, undefined, {}, [], true])('%s is not', (value) => {
      expect(isCoord(value)).toBe(false);
    });
  });

  describe('clampPos', () => {
    it('keeps a number that is already inside, and the two edges', () => {
      expect(clampPos(0)).toBe(0);
      expect(clampPos(42)).toBe(42);
      expect(clampPos(100)).toBe(100);
    });

    it('pulls a number back to the nearest edge', () => {
      expect(clampPos(-0.1)).toBe(0);
      expect(clampPos(100.1)).toBe(100);
      expect(clampPos(-1e9)).toBe(0);
      expect(clampPos(1e9)).toBe(100);
    });

    it('rounds to one decimal', () => {
      expect(clampPos(33.33)).toBe(33.3);
      expect(clampPos(33.35)).toBe(33.4);
      expect(clampPos(99.96)).toBe(100);
    });
  });

  describe('defaultSlot', () => {
    it('starts at the top left with a margin and goes left to right', () => {
      expect(defaultSlot(0)).toEqual({ x: 4, y: 4 });
      expect(defaultSlot(1)).toEqual({ x: 27, y: 4 });
      expect(defaultSlot(4)).toEqual({ x: 96, y: 4 });
    });

    it('goes down a row after five places', () => {
      expect(defaultSlot(5)).toEqual({ x: 4, y: 29 });
      expect(defaultSlot(19)).toEqual({ x: 96, y: 79 });
    });

    it('starts a shifted layer after the 20 places of the grid', () => {
      expect(defaultSlot(20)).toEqual({ x: 7, y: 7 });
      expect(defaultSlot(40)).toEqual({ x: 10, y: 10 });
    });

    it('is the same every time', () => {
      expect(defaultSlot(17)).toEqual(defaultSlot(17));
    });

    it('gives a different place to each of the 60 pins a board can hold, all inside the board', () => {
      const slots = Array.from({ length: MAX_PINS }, (_, i) => defaultSlot(i));

      expect(new Set(slots.map((s) => `${s.x},${s.y}`)).size).toBe(MAX_PINS);
      for (const s of slots) {
        expect(s.x).toBeGreaterThanOrEqual(0);
        expect(s.x).toBeLessThanOrEqual(100);
        expect(s.y).toBeGreaterThanOrEqual(0);
        expect(s.y).toBeLessThanOrEqual(100);
      }
    });
  });

  describe('nextFreeSlot', () => {
    it('is the first place when the board is empty', () => {
      expect(nextFreeSlot([])).toEqual(defaultSlot(0));
    });

    it('is the next place after the ones in use', () => {
      expect(nextFreeSlot([defaultSlot(0), defaultSlot(1)])).toEqual(defaultSlot(2));
    });

    it('fills a gap left by a note that was removed', () => {
      expect(nextFreeSlot([defaultSlot(0), defaultSlot(2)])).toEqual(defaultSlot(1));
    });

    it('skips a place when a moved note sits on it, even a little off', () => {
      const nearlyThere: Position = { x: defaultSlot(0).x + 0.4, y: defaultSlot(0).y - 0.4 };

      expect(nextFreeSlot([nearlyThere])).toEqual(defaultSlot(1));
    });

    it('does not skip a place that a note only touches on one axis', () => {
      const sameRow: Position = { x: 70, y: defaultSlot(0).y };

      expect(nextFreeSlot([sameRow])).toEqual(defaultSlot(0));
    });

    it('always finds a free place, also when notes were dragged to every grid place of the board', () => {
      const taken: Position[] = [];
      for (let i = 0; i < MAX_PINS; i++) {
        const slot = nextFreeSlot(taken);
        expect(taken.some((t) => t.x === slot.x && t.y === slot.y)).toBe(false);
        taken.push(slot);
      }
    });
  });
});
