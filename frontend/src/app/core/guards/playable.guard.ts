import { HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { CaseService } from '../services/case.service';

/**
 * Keeps people out of the investigation room of a draft case (no solution, or too few suspects/evidence).
 * Run it after authGuard. It does not wait for AuthService.restoring: it never looks at the user,
 * only at the case, and GET /api/cases/:id is public.
 *  - id not a whole number > 0: /not-found, no API call
 *  - case is playable: allowed
 *  - case is a draft: /cases/:id, where the page shows the Draft tag and the disabled start button
 *  - 404: /not-found; any other error (API down, 500): /cases/:id, where the page shows its own error
 * The server still refuses attempts on a draft; this guard only saves the user a dead screen.
 */
export const playableGuard: CanActivateFn = (route) => {
  const caseService = inject(CaseService);
  const router = inject(Router);

  const id = Number(route.paramMap.get('id') ?? '');
  // Number('') is 0 and Number('1.5') is not an integer: accept only whole positive numbers
  if (!Number.isInteger(id) || id <= 0) {
    return router.createUrlTree(['/not-found']);
  }

  const detailPage = router.createUrlTree(['/cases', id]);

  return caseService.get(id).pipe(
    map((caseFile) => (caseFile.playable ? true : detailPage)),
    catchError((err) =>
      of(err instanceof HttpErrorResponse && err.status === 404 ? router.createUrlTree(['/not-found']) : detailPage),
    ),
  );
};
