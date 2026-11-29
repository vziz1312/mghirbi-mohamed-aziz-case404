import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { MyStatus } from '../models/investigation.model';

/** Talks to the player side of /api/cases/{id}: where the logged-in user stands on a case. */
@Injectable({ providedIn: 'root' })
export class InvestigationService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/cases';

  /** Needs a token. The auth interceptor adds it. */
  myStatus(caseId: number): Observable<MyStatus> {
    return this.http.get<MyStatus>(`${this.url}/${caseId}/my-status`);
  }
}
