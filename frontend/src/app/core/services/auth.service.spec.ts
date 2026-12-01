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

  // ---- restoring: true while a stored token's /me call is pending ----

  it('restoring is false when there is no stored token: there is nothing to wait for', () => {
    const service = createService();

    expect(service.restoring()).toBe(false);
  });

  it('restoring is true right after a reload, until /me answers', () => {
    localStorage.setItem('case404.token', 'jwt-token');
    const service = createService();

    expect(service.restoring()).toBe(true);
    expect(service.currentUser()).toBeNull();   // the token is there but the user is not known yet
    http.expectOne('/api/auth/me').flush(holmes);
  });

  it('restoring becomes false when /me succeeds', () => {
    localStorage.setItem('case404.token', 'jwt-token');
    const service = createService();

    http.expectOne('/api/auth/me').flush(holmes);

    expect(service.restoring()).toBe(false);
    expect(service.currentUser()?.username).toBe('holmes');
  });

  it('restoring becomes false when /me fails with a 401, and the user is logged out', () => {
    localStorage.setItem('case404.token', 'old-token');
    const service = createService();

    http.expectOne('/api/auth/me').flush({ detail: 'expired' }, { status: 401, statusText: 'Unauthorized' });

    expect(service.restoring()).toBe(false);
    expect(service.isLoggedIn()).toBe(false);
  });

  it('restoring becomes false when /me fails because the API is unreachable, and the token is kept', () => {
    localStorage.setItem('case404.token', 'jwt-token');
    const service = createService();

    http.expectOne('/api/auth/me').error(new ProgressEvent('error'));   // status 0: no answer at all

    expect(service.restoring()).toBe(false);   // a guard must not wait forever for a dead server
    expect(service.isLoggedIn()).toBe(true);
    expect(service.currentUser()).toBeNull();
    expect(localStorage.getItem('case404.token')).toBe('jwt-token');
  });

  it('restoring becomes false when /me fails with a 500, and the token is kept', () => {
    localStorage.setItem('case404.token', 'jwt-token');
    const service = createService();

    http.expectOne('/api/auth/me').flush({ detail: 'boom' }, { status: 500, statusText: 'Server Error' });

    expect(service.restoring()).toBe(false);
    expect(localStorage.getItem('case404.token')).toBe('jwt-token');
  });

  it('a late /me answer after a logout does not set the user again', () => {
    localStorage.setItem('case404.token', 'jwt-token');
    const service = createService();
    const me = http.expectOne('/api/auth/me');

    service.logout();   // the user logs out while /me is still pending
    me.flush(holmes);   // the answer arrives late

    expect(service.currentUser()).toBeNull();
    expect(service.isLoggedIn()).toBe(false);
    expect(service.restoring()).toBe(false);
  });

  it('logout() ends the restoring wait, so a waiting guard is released', () => {
    localStorage.setItem('case404.token', 'jwt-token');
    const service = createService();

    service.logout();

    expect(service.restoring()).toBe(false);
    http.expectOne('/api/auth/me').flush(holmes);
  });

  // ---- canModify: the author or an ADMIN ----

  const admin: User = { ...holmes, id: 2, username: 'root', role: 'ADMIN' };

  function loginAs(user: User): AuthService {
    const service = createService();
    service.login({ username: user.username, password: 'elementary-1887' }).subscribe();
    http.expectOne('/api/auth/login').flush({ ...loginAnswer, user });
    return service;
  }

  it('canModify is true for the author of the case', () => {
    expect(loginAs(holmes).canModify({ authorUsername: 'holmes' })).toBe(true);
  });

  it('canModify is false for a user who is not the author', () => {
    expect(loginAs(holmes).canModify({ authorUsername: 'watson' })).toBe(false);
  });

  it('canModify is true for an ADMIN, even on the case of another author', () => {
    expect(loginAs(admin).canModify({ authorUsername: 'watson' })).toBe(true);
  });

  it('a case with no author is ADMIN-only: false for a user, true for an ADMIN', () => {
    expect(loginAs(holmes).canModify({ authorUsername: null })).toBe(false);
  });

  it('canModify is true for an ADMIN on a case with no author', () => {
    expect(loginAs(admin).canModify({ authorUsername: null })).toBe(true);
  });

  it('canModify is false when nobody is logged in', () => {
    const service = createService();

    expect(service.canModify({ authorUsername: 'holmes' })).toBe(false);
    expect(service.canModify({ authorUsername: null })).toBe(false);
  });

  it('canModify follows the user: it is false until /me answers after a reload, then true for the author', () => {
    localStorage.setItem('case404.token', 'jwt-token');
    const service = createService();

    expect(service.canModify({ authorUsername: 'holmes' })).toBe(false);   // user not restored yet
    http.expectOne('/api/auth/me').flush(holmes);
    expect(service.canModify({ authorUsername: 'holmes' })).toBe(true);
  });

  // ---- updateProfile: display name and avatar ----

  it('updateProfile() sends only the two fields to /api/users/me/profile (no id) and updates the user signal', () => {
    const service = loginAs(holmes);
    const updated: User = { ...holmes, displayName: 'Sherlock', avatar: 'magnifier' };
    let answer: User | undefined;

    service.updateProfile({ displayName: 'Sherlock', avatar: 'magnifier' }).subscribe((user) => (answer = user));
    const req = http.expectOne('/api/users/me/profile');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ displayName: 'Sherlock', avatar: 'magnifier' });
    req.flush(updated);

    expect(answer).toEqual(updated);
    expect(service.currentUser()?.displayName).toBe('Sherlock');
    expect(service.currentUser()?.avatar).toBe('magnifier');
    expect(service.currentUser()?.username).toBe('holmes');
  });

  it('updateProfile() leaves the user signal alone when the server refuses (400)', () => {
    const service = loginAs(holmes);
    let failed = false;

    service.updateProfile({ displayName: null, avatar: 'nope' }).subscribe({ error: () => (failed = true) });
    http.expectOne('/api/users/me/profile').flush(
      { errors: { avatar: 'Unknown avatar' } },
      { status: 400, statusText: 'Bad Request' },
    );

    expect(failed).toBe(true);
    expect(service.currentUser()).toEqual(holmes);
  });

  it('a late updateProfile answer after a logout does not bring the user back', () => {
    const service = loginAs(holmes);

    service.updateProfile({ displayName: 'Sherlock', avatar: null }).subscribe();
    const pending = http.expectOne('/api/users/me/profile');
    service.logout();   // the user logs out while the request is still in flight
    pending.flush({ ...holmes, displayName: 'Sherlock' });   // the answer arrives late

    expect(service.currentUser()).toBeNull();
    expect(service.isLoggedIn()).toBe(false);
  });

  it('a late updateProfile answer after logging in as someone else does not overwrite the new user', () => {
    const service = loginAs(holmes);
    service.updateProfile({ displayName: 'Sherlock', avatar: null }).subscribe();
    const pending = http.expectOne('/api/users/me/profile');

    const watson: User = { ...holmes, id: 3, username: 'watson', email: 'watson@baker-street.uk' };
    service.login({ username: 'watson', password: 'x' }).subscribe();
    http.expectOne('/api/auth/login').flush({ ...loginAnswer, token: 'other-token', user: watson });
    pending.flush({ ...holmes, displayName: 'Sherlock' });

    expect(service.currentUser()?.username).toBe('watson');
    expect(service.currentUser()?.displayName).toBeUndefined();
  });
});
