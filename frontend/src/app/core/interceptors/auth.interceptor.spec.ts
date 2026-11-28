import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  const token = signal<string | null>(null);
  const logout = vi.fn();
  const navigate = vi.fn();
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    token.set(null);
    logout.mockClear();
    navigate.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        // Fake AuthService and Router: the test only looks at what the interceptor asks them to do.
        { provide: AuthService, useValue: { token, logout } },
        { provide: Router, useValue: { url: '/cases/1/edit', navigate } },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('adds the Bearer token to /api requests when logged in', () => {
    token.set('jwt-token');

    http.get('/api/cases').subscribe();

    expect(backend.expectOne('/api/cases').request.headers.get('Authorization')).toBe('Bearer jwt-token');
  });

  it('adds nothing when logged out, or when the URL is not /api', () => {
    http.get('/api/cases').subscribe();
    expect(backend.expectOne('/api/cases').request.headers.has('Authorization')).toBe(false);

    token.set('jwt-token');
    http.get('https://example.com/data').subscribe();
    expect(backend.expectOne('https://example.com/data').request.headers.has('Authorization')).toBe(false);
  });

  it('on a 401 to a request that carried a token: logs out and goes to /login', () => {
    token.set('old-token');

    http.get('/api/cases').subscribe({ error: () => undefined });
    backend.expectOne('/api/cases').flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(logout).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: '/cases/1/edit' } });
  });

  it('a 401 without a token (wrong password) does not log out or redirect', () => {
    http.post('/api/auth/login', {}).subscribe({ error: () => undefined });
    backend.expectOne('/api/auth/login').flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(logout).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });
});
