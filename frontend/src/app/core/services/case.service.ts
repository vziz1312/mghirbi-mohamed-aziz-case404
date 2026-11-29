import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { CaseFile, CaseInput } from '../models/case-file.model';
import { apiErrorMessage } from '../utils/api-error';

@Injectable({ providedIn: 'root' })
export class CaseService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/cases';

  private readonly _cases = signal<CaseFile[]>([]);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);

  readonly cases = this._cases.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();


  readonly totalCases = computed(() => this._cases().length);
  readonly openCases = computed(() => this._cases().filter((c) => c.status !== 'CLOSED').length);
  readonly totalSuspects = computed(() => this._cases().reduce((sum, c) => sum + c.suspectCount, 0));
  readonly totalEvidence = computed(() => this._cases().reduce((sum, c) => sum + c.evidenceCount, 0));

  load(): void {
    this._loading.set(true);
    this._error.set(null);
    this.http.get<CaseFile[]>(this.url).subscribe({
      next: (cases) => {
        this._cases.set(cases);
        this._loading.set(false);
      },
      error: (err) => {
        this._error.set(apiErrorMessage(err));
        this._loading.set(false);
      },
    });
  }

  get(id: number): Observable<CaseFile> {
    return this.http.get<CaseFile>(`${this.url}/${id}`);
  }

  /**
   * The cases written by the logged-in user (GET /api/cases/mine, needs a token). The caller keeps the
   * result: it does not touch the shared list above, which holds every case for the archive and dashboard.
   */
  mine(): Observable<CaseFile[]> {
    return this.http.get<CaseFile[]>(`${this.url}/mine`);
  }

  create(input: CaseInput): Observable<CaseFile> {
    return this.http
      .post<CaseFile>(this.url, input)
      .pipe(tap((created) => this._cases.update((list) => [...list, created])));
  }

  update(id: number, input: CaseInput): Observable<CaseFile> {
    return this.http
      .put<CaseFile>(`${this.url}/${id}`, input)
      .pipe(tap((updated) => this._cases.update((list) => list.map((c) => (c.id === id ? updated : c)))));
  }

  delete(id: number): Observable<void> {
    return this.http
      .delete<void>(`${this.url}/${id}`)
      .pipe(tap(() => this._cases.update((list) => list.filter((c) => c.id !== id))));
  }
}
