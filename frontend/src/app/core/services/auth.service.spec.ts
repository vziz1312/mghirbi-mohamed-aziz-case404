import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthResponse, User } from '../models/auth.model';
import { AuthService } from './auth.service';

const holmes: User = {
  id: 1,
  username: 'holmes',
  email: 'holmes@baker-street.uk',
  role: 'USER',
  createdAt: '2026-11-01T10:00:00Z',
};

const loginAnswer: AuthResponse = {
  token: 'jwt-token',
  tokenType: 'Bearer',
  expiresInSeconds: 3600,
  user: holmes,
};

describe('AuthService', () => {
  let http: HttpTestingController;

  /** Build the service after the test has prepared localStorage (the constructor reads it). */
  function createService(): AuthService {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(AuthService);
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => http.verify());

  it('starts logged out', () => {
    const service = createService();

    expect(service.isLoggedIn()).toBe(false);
    expect(service.currentUser()).toBeNull();
  });

  it('login() stores the token and the user, and isLoggedIn becomes true', () => {
    const service = createService();

    service.login({ username: 'holmes', password: 'elementary-1887' }).subscribe();
    const req = http.expectOne('/api/auth/login');
    expect(req.request.method).toBe('POST');
    req.flush(loginAnswer);

    expect(service.isLoggedIn()).toBe(true);
    expect(service.currentUser()?.username).toBe('holmes');
    expect(localStorage.getItem('case404.token')).toBe('jwt-token');
  });

  it('register() creates the account then logs in with the same credentials', () => {
    const service = createService();
    const input = { username: 'holmes', email: 'holmes@baker-street.uk', password: 'elementary-1887' };

    service.register(input).subscribe();
    http.expectOne('/api/auth/register').flush(holmes);

    const loginReq = http.expectOne('/api/auth/login');
    expect(loginReq.request.body).toEqual({ username: 'holmes', password: 'elementary-1887' });
    loginReq.flush(loginAnswer);

    expect(service.isLoggedIn()).toBe(true);
  });

  it('logout() clears the signals and the stored token', () => {
    const service = createService();
    service.login({ username: 'holmes', password: 'elementary-1887' }).subscribe();
    http.expectOne('/api/auth/login').flush(loginAnswer);

    service.logout();

    expect(service.isLoggedIn()).toBe(false);
    expect(service.currentUser()).toBeNull();
    expect(localStorage.getItem('case404.token')).toBeNull();
  });

  it('after a reload, a stored token is used to ask /me who the user is', () => {
    localStorage.setItem('case404.token', 'jwt-token');
    const service = createService();

    const req = http.expectOne('/api/auth/me');
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-token');
    req.flush(holmes);

    expect(service.isLoggedIn()).toBe(true);
    expect(service.currentUser()?.username).toBe('holmes');
  });

  it('an expired stored token (401 from /me) logs the user out', () => {
    localStorage.setItem('case404.token', 'old-token');
    const service = createService();

    http.expectOne('/api/auth/me').flush({ detail: 'expired' }, { status: 401, statusText: 'Unauthorized' });

    expect(service.isLoggedIn()).toBe(false);
    expect(localStorage.getItem('case404.token')).toBeNull();
  });
});
