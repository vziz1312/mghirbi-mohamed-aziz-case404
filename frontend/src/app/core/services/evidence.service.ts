import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Evidence, EvidenceInput } from '../models/evidence.model';

/** Talks to /api/evidence. Holds the evidence of the case being viewed. */
@Injectable({ providedIn: 'root' })
export class EvidenceService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/evidence';

  private readonly _evidence = signal<Evidence[]>([]);
  readonly evidence = this._evidence.asReadonly();

  loadByCase(caseId: number): Observable<Evidence[]> {
    const params = new HttpParams().set('caseId', caseId);
    return this.http
      .get<Evidence[]>(this.url, { params })
      .pipe(tap((list) => this._evidence.set(list)));
  }

  get(id: number): Observable<Evidence> {
    return this.http.get<Evidence>(`${this.url}/${id}`);
  }

  create(input: EvidenceInput): Observable<Evidence> {
    return this.http.post<Evidence>(this.url, input);
  }

  update(id: number, input: EvidenceInput): Observable<Evidence> {
    return this.http.put<Evidence>(`${this.url}/${id}`, input);
  }

  delete(id: number): Observable<void> {
    return this.http
      .delete<void>(`${this.url}/${id}`)
      .pipe(tap(() => this._evidence.update((list) => list.filter((e) => e.id !== id))));
  }
}
