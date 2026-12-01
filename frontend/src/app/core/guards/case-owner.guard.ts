import { HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, filter, map, of, switchMap, take } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { CaseService } from '../services/case.service';

/**
 * Protects manage/edit pages: only the author of the case or an ADMIN gets in.
 * Run it after authGuard, so a logged-out visitor is already sent to /login.
 *  - the case does not exist (404) or the id is not a number: redirect to /not-found
 *  - the user is not allowed: redirect to the public case file /cases/:id
 *  - any other error (API down, 500): also /cases/:id, where the page shows its own error
 * The server still checks every change; this guard only keeps people out of screens they cannot use.
 */
export const caseOwnerGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const caseService = inject(CaseService);
  const router = inject(Router);

  const rawId = route.paramMap.get('id') ?? '';
  const id = Number(rawId);
  // Number('') is 0 and Number('1.5') is not an integer: accept only whole positive numbers
  if (!Number.isInteger(id) || id <= 0) {
    return router.createUrlTree(['/not-found']);
  }

  const publicPage = router.createUrlTree(['/cases', id]);

  // After a page reload the user is not known until /me answers: wait, or the real author would be bounced.
  return toObservable(auth.restoring).pipe(
    filter((restoring) => !restoring),
    take(1),
    switchMap(() => caseService.get(id)),
    map((caseFile) => (auth.canModify(caseFile) ? true : publicPage)),
    catchError((err) =>
      of(err instanceof HttpErrorResponse && err.status === 404 ? router.createUrlTree(['/not-found']) : publicPage),
    ),
  );
};
