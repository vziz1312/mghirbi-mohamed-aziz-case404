import { authGuard } from './core/guards/auth.guard';
import { routes } from './app.routes';

describe('routes', () => {
  it('/profile/edit is behind authGuard and lazy-loaded', () => {
    const route = routes.find((r) => r.path === 'profile/edit');

    expect(route).toBeDefined();
    expect(route?.canActivate).toContain(authGuard);
    expect(route?.loadComponent).toBeTypeOf('function');
  });

  it('/profile/edit is declared before the "**" wildcard, or it would show "not found"', () => {
    const paths = routes.map((r) => r.path);

    expect(paths.indexOf('profile/edit')).toBeGreaterThan(-1);
    expect(paths.indexOf('profile/edit')).toBeLessThan(paths.indexOf('**'));
  });
});
