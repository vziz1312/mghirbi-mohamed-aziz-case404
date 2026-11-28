import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

/**
 * Runs on every HttpClient request.
 *  1. Adds "Authorization: Bearer <token>" to calls to our API (/api...) when logged in.
 *  2. If the API answers 401 to a request that carried a token, the token is no longer
 *     valid (expired): log out and send the user to /login.
 *
 * A 401 on a request WITHOUT a token (for example a wrong password on /login)
 * is not touched: the login page shows that error itself.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  // Not our API, or the caller already set its own header (AuthService.restoreUser does):
  // leave it alone. Checking this first also avoids asking for AuthService while it is
  // still being built, because its constructor makes a request.
  if (!req.url.startsWith('/api') || req.headers.has('Authorization')) {
    return next(req);
  }

  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.token();

  if (token === null) {
    return next(req);
  }

  const withToken = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });

  return next(withToken).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        const returnUrl = router.url;
        auth.logout();
        router.navigate(['/login'], { queryParams: { returnUrl } });
      }
      // Always pass the error on, so the component that made the call can still react.
      return throwError(() => error);
    }),
  );
};
