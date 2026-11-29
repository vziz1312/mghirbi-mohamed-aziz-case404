import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AccusationRequest,
  AccusationResult,
  FlagRequest,
  FlagResult,
  MyFlags,
  MySolution,
  MyStatus,
} from '../models/investigation.model';

/** Talks to the player side of /api/cases/{id}: where the logged-in user stands on a case. */
@Injectable({ providedIn: 'root' })
export class InvestigationService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/cases';

  /** Needs a token. The auth interceptor adds it. */
  myStatus(caseId: number): Observable<MyStatus> {
    return this.http.get<MyStatus>(`${this.url}/${caseId}/my-status`);
  }

  /**
   * The verdict (points, explanation, key evidence) of a case the user already solved, so it
   * survives a refresh. Needs a token. 403 if the user has not solved the case, 404 if it does not exist.
   * The result goes back to the caller. It is never stored or logged here.
   */
  mySolution(caseId: number): Observable<MySolution> {
    return this.http.get<MySolution>(`${this.url}/${caseId}/my-solution`);
  }

  /**
   * Accuse one suspect with the evidence that proves it. Needs a token.
   * Wrong answer: only { correct: false, attemptsLeft }. Right answer: also the explanation.
   * Errors (ProblemDetail): 400 ids not from this case, 403 you wrote it, 409 solved or no attempts left.
   * The result goes back to the caller. It is never stored or logged here.
   */
  accuse(caseId: number, request: AccusationRequest): Observable<AccusationResult> {
    return this.http.post<AccusationResult>(`${this.url}/${caseId}/accuse`, request);
  }

  /**
   * Flag that a statement is contradicted by an evidence item. Needs a token.
   * The answer is only { correct, wrongFlagsLeft }: the server never says which pair is real.
   * Errors (ProblemDetail): 400 ids not from this case, 403 you wrote it, 409 solved or no wrong flags left.
   */
  flag(caseId: number, request: FlagRequest): Observable<FlagResult> {
    return this.http.post<FlagResult>(`${this.url}/${caseId}/flag`, request);
  }

  /** The contradictions the user found (correct flags only) and the wrong flags left. Needs a token. */
  myFlags(caseId: number): Observable<MyFlags> {
    return this.http.get<MyFlags>(`${this.url}/${caseId}/my-flags`);
  }
}
