import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Suspect, SuspectInput } from '../models/suspect.model';

/** Talks to /api/suspects. Holds the suspects of the case being viewed. */
@Injectable({ providedIn: 'root' })
export class SuspectService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/suspects';

  private readonly _suspects = signal<Suspect[]>([]);
  readonly suspects = this._suspects.asReadonly();

  loadByCase(caseId: number): Observable<Suspect[]> {
    const params = new HttpParams().set('caseId', caseId);
    return this.http
      .get<Suspect[]>(this.url, { params })
      .pipe(tap((list) => this._suspects.set(list)));
  }

  get(id: number): Observable<Suspect> {
    return this.http.get<Suspect>(`${this.url}/${id}`);
  }

  create(input: SuspectInput): Observable<Suspect> {
    return this.http.post<Suspect>(this.url, input);
  }

  update(id: number, input: SuspectInput): Observable<Suspect> {
    return this.http.put<Suspect>(`${this.url}/${id}`, input);
  }

  delete(id: number): Observable<void> {
    return this.http
      .delete<void>(`${this.url}/${id}`)
      .pipe(tap(() => this._suspects.update((list) => list.filter((s) => s.id !== id))));
  }
}
