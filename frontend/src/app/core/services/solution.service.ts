import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Solution, SolutionInput } from '../models/solution.model';

/**
 * Talks to /api/cases/:id/solution, the author's solution editor. Both calls need a token (the auth
 * interceptor adds it) and the server answers 403 to anyone but the author or an ADMIN.
 * Holds the draft of the case being managed, like SuspectService holds its suspects.
 */
@Injectable({ providedIn: 'root' })
export class SolutionService {
  private readonly http = inject(HttpClient);

  private readonly _solution = signal<Solution | null>(null);
  /** The draft of the case being managed. null until it is loaded. */
  readonly solution = this._solution.asReadonly();

  /** GET /api/cases/:id/solution. While nothing is saved, the draft is empty (not a 404). */
  load(caseId: number): Observable<Solution> {
    return this.http
      .get<Solution>(this.url(caseId))
      .pipe(tap((solution) => this._solution.set(solution)));
  }

  /** PUT /api/cases/:id/solution. Replaces the whole solution; the answer is the new draft and checklist. */
  save(caseId: number, input: SolutionInput): Observable<Solution> {
    return this.http
      .put<Solution>(this.url(caseId), input)
      .pipe(tap((solution) => this._solution.set(solution)));
  }

  /** Forgets the draft, so the next case never briefly shows the previous one (this service is a singleton). */
  clear(): void {
    this._solution.set(null);
  }

  private url(caseId: number): string {
    return `/api/cases/${caseId}/solution`;
  }
}
