import { TestBed } from '@angular/core/testing';
import { KnownIds, add, emptyBoard } from './board-state';
import { BoardStorageService } from './board-storage.service';

const known: KnownIds = { suspectIds: new Set([3]), evidenceIds: new Set([7]) };
const board = add(emptyBoard(), { kind: 'suspect', refId: 3 }, 10, 20);
const KEY = 'case404.investigation-board.nora.1';

describe('BoardStorageService', () => {
  let service: BoardStorageService;

  beforeEach(() => {
    localStorage.clear();
    service = TestBed.inject(BoardStorageService);
  });

  afterEach(() => vi.restoreAllMocks());

  it('gives an empty board when nothing was saved', () => {
    expect(service.load('nora', 1, known)).toEqual(emptyBoard());
  });

  it('saves a board with its version and reads it back', () => {
    expect(service.save('nora', 1, board)).toBe(true);

    expect(JSON.parse(localStorage.getItem(KEY)!)).toMatchObject({ version: 1 });
    expect(service.load('nora', 1, known)).toEqual(board);
  });

  it('keeps one board per user and per case', () => {
    service.save('nora', 1, board);

    expect(service.load('victor', 1, known)).toEqual(emptyBoard());
    expect(service.load('nora', 2, known)).toEqual(emptyBoard());
  });

  it('does not touch the key of the old case board', () => {
    localStorage.setItem('case404.board.nora.1', 'old');

    service.save('nora', 1, board);

    expect(localStorage.getItem('case404.board.nora.1')).toBe('old');
  });

  it('ignores corrupt JSON', () => {
    localStorage.setItem(KEY, '{not json');

    expect(service.load('nora', 1, known)).toEqual(emptyBoard());
  });

  it('ignores a board of another version', () => {
    localStorage.setItem(KEY, JSON.stringify({ ...board, version: 99 }));

    expect(service.load('nora', 1, known)).toEqual(emptyBoard());
  });

  it('drops ids the case no longer has', () => {
    service.save('nora', 1, board);

    const edited: KnownIds = { suspectIds: new Set(), evidenceIds: new Set([7]) };

    expect(service.load('nora', 1, edited)).toEqual(emptyBoard());
  });

  it('gives an empty board when the browser refuses to read', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(service.load('nora', 1, known)).toEqual(emptyBoard());
  });

  it('returns false, without throwing, when the browser refuses to save', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });

    expect(service.save('nora', 1, board)).toBe(false);
  });
});
