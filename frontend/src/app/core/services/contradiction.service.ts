import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { ContradictionPair, Contradictions } from '../models/contradiction.model';

/**
 * Talks to /api/cases/:id/contradictions, the author's contradiction editor. Both calls need a token
 * (the auth interceptor adds it) and the server answers 403 to anyone but the author or an ADMIN.
 * Holds the pairs of the case being managed, like SolutionService holds its draft.
 */
@Injectable({ providedIn: 'root' })
export class ContradictionService {
  private readonly http = inject(HttpClient);

  private readonly _pairs = signal<ContradictionPair[] | null>(null);
  /** The saved pairs of the case being managed. null until they are loaded. */
  readonly pairs = this._pairs.asReadonly();

  /** GET /api/cases/:id/contradictions. While none is defined the list is empty (not a 404). */
  load(caseId: number): Observable<Contradictions> {
    return this.http
      .get<Contradictions>(this.url(caseId))
      .pipe(tap((answer) => this._pairs.set(answer.contradictions)));
  }

  /**
   * PUT /api/cases/:id/contradictions. Replaces the whole list. The signal is set from the answer only,
   * so a refused save (400, 403) leaves the previous list on screen.
   */
  save(caseId: number, pairs: ContradictionPair[]): Observable<Contradictions> {
    const body: Contradictions = { contradictions: pairs };
    return this.http
      .put<Contradictions>(this.url(caseId), body)
      .pipe(tap((answer) => this._pairs.set(answer.contradictions)));
  }

  /** Forgets the pairs, so the next case never briefly shows the previous one (this service is a singleton). */
  clear(): void {
    this._pairs.set(null);
  }

  private url(caseId: number): string {
    return `/api/cases/${caseId}/contradictions`;
  }
}
