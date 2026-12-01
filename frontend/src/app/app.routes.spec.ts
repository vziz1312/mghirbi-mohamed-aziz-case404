import { authGuard } from './core/guards/auth.guard';
import { routes } from './app.routes';

describe('routes', () => {
  it("'' is the landing page (lazy, public, not a redirect) and it comes before the '**' wildcard", () => {
    const landing = routes.find((r) => r.path === '');

    expect(landing).toBeDefined();
    expect(landing?.redirectTo).toBeUndefined();
    expect(landing?.pathMatch).toBe('full');
    expect(landing?.canActivate).toBeUndefined();
    expect(landing?.loadComponent).toBeTypeOf('function');
    expect(routes.indexOf(landing!)).toBeLessThan(routes.findIndex((r) => r.path === '**'));
  });

  it('/dashboard is still its own public, lazy page', () => {
    const dashboard = routes.find((r) => r.path === 'dashboard');

    expect(dashboard).toBeDefined();
    expect(dashboard?.canActivate).toBeUndefined();
    expect(dashboard?.loadComponent).toBeTypeOf('function');
  });

  it('/cases/new, the target of "Create a case", is behind authGuard and above cases/:id', () => {
    const paths = routes.map((r) => r.path);
    const create = routes.find((r) => r.path === 'cases/new');

    expect(create?.canActivate).toContain(authGuard);
    expect(paths.indexOf('cases/new')).toBeLessThan(paths.indexOf('cases/:id'));
  });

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
