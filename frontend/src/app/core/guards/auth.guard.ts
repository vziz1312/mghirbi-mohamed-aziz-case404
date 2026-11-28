import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * Protects the create/edit pages. Logged in: the page opens.
 * Logged out: redirect to /login?returnUrl=<the page they wanted>, so the
 * login page can bring them back after a successful sign-in.
 */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.isLoggedIn()) {
    return true;
  }
  // Returning a UrlTree tells the router "go here instead".
  return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};
