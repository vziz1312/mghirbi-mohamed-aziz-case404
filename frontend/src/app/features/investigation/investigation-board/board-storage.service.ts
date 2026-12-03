import { Injectable } from '@angular/core';
import { BoardState, KnownIds, emptyBoard, parse } from './board-state';

/**
 * Saves the Investigation board in this browser's localStorage, one board per user and per case.
 * Nothing is sent to the API. Nothing here ever throws: localStorage can be blocked (private window,
 * site data off) or full, and that must never break the page.
 */
@Injectable({ providedIn: 'root' })
export class BoardStorageService {
  /** The saved board, cleaned against the ids the case has now. Empty when there is none. */
  load(username: string, caseId: number, known: KnownIds): BoardState {
    try {
      return parse(localStorage.getItem(this.key(username, caseId)), known);
    } catch {
      return emptyBoard();
    }
  }

  /** Returns false when the browser refuses to save. */
  save(username: string, caseId: number, board: BoardState): boolean {
    try {
      localStorage.setItem(this.key(username, caseId), JSON.stringify(board));
      return true;
    } catch {
      return false;
    }
  }

  /** Not the key of the old case board (case404.board.*), so the two never read each other. */
  private key(username: string, caseId: number): string {
    return `case404.investigation-board.${username}.${caseId}`;
  }
}
