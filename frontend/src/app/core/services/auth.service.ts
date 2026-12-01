import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, switchMap, tap } from 'rxjs';
import { AuthResponse, LoginInput, RegisterInput, UpdateProfileInput, User } from '../models/auth.model';
import { CaseFile } from '../models/case-file.model';

const TOKEN_KEY = 'case404.token';

/**
 * Who is logged in. The token is the proof of login; the user is who owns it.
 * Same pattern as CaseService: private writable signals, read-only ones exposed.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/auth';
  private readonly profileUrl = '/api/users/me/profile';

  private readonly _token = signal<string | null>(this.readToken());
  private readonly _user = signal<User | null>(null);

  readonly token = this._token.asReadonly();
  readonly currentUser = this._user.asReadonly();
  readonly isLoggedIn = computed(() => this._token() !== null);

  /**
   * True while a stored token's /me call is pending (right after a page reload): the token is there but
   * the user is not known yet. A route guard waits for it to become false before it judges anyone.
   * It becomes false when /me answers, whether it succeeds or fails.
   */
  private readonly _restoring = signal(this._token() !== null);
  readonly restoring = this._restoring.asReadonly();

  constructor() {
    // After a page reload the token is still in localStorage but the user is not:
    // ask the API who owns the token.
    if (this._token() !== null) {
      this.restoreUser();
    }
  }

  login(input: LoginInput): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.url}/login`, input).pipe(
      tap((response) => {
        this.saveToken(response.token);
        this._token.set(response.token);
        this._user.set(response.user);
      }),
    );
  }

  /** Creates the account, then logs in with the same credentials so the user is signed in. */
  register(input: RegisterInput): Observable<AuthResponse> {
    return this.http
      .post<User>(`${this.url}/register`, input)
      .pipe(switchMap(() => this.login({ username: input.username, password: input.password })));
  }

  /**
   * Saves the display name and the avatar of the logged-in user (PUT /api/users/me/profile: no id in the
   * URL, the server reads the user from the token) and refreshes the user signal, so the header changes
   * at once. The answer is only applied if the same token is still the current one: if the user logged
   * out (or in as someone else) while the request was in flight, the late answer must not bring the old
   * user back. Same idea as restoreUser().
   */
  updateProfile(input: UpdateProfileInput): Observable<User> {
    const sentToken = this._token();
    return this.http.put<User>(this.profileUrl, input).pipe(
      tap((user) => {
        if (sentToken !== null && this._token() === sentToken) {
          this._user.set(user);
        }
      }),
    );
  }

  /**
   * The author of the case, or an ADMIN. Reads the user signal, so it also works inside computed() and
   * templates. A case with no author (written by the CASE/404 team) is ADMIN-only, like on the server.
   * The server still checks on every change: this only decides what the screen shows.
   */
  canModify(caseFile: Pick<CaseFile, 'authorUsername'>): boolean {
    const user = this._user();
    if (user === null) {
      return false;
    }
    return user.role === 'ADMIN' || (caseFile.authorUsername !== null && caseFile.authorUsername === user.username);
  }

  logout(): void {
    this.saveToken(null);
    this._token.set(null);
    this._user.set(null);
    // Nobody is left to restore: release any guard that is waiting
    this._restoring.set(false);
  }

  private restoreUser(): void {
    // The token this request was sent with. If it is not the current token when the answer arrives,
    // the user logged out (or in as someone else) meanwhile and the answer is stale.
    const sentToken = this._token();
    const headers = new HttpHeaders({ Authorization: `Bearer ${sentToken}` });
    this.http.get<User>(`${this.url}/me`, { headers }).subscribe({
      next: (user) => {
        // A late answer after a logout must not log the user in again
        if (this._token() === sentToken) {
          this._user.set(user);
        }
        this._restoring.set(false);
      },
      error: (err) => {
        // Whatever the failure, the wait is over: the guard must not hang on an unreachable API
        this._restoring.set(false);
        // 401 = the token is expired or invalid: forget it. Any other error
        // (API down) keeps the token so the user is not logged out for nothing.
        if (err instanceof HttpErrorResponse && err.status === 401 && this._token() === sentToken) {
          this.logout();
        }
      },
    });
  }

  // localStorage can throw (private window, blocked site data), so every access is wrapped.
  private readToken(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }

  private saveToken(token: string | null): void {
    try {
      if (token === null) {
        localStorage.removeItem(TOKEN_KEY);
      } else {
        localStorage.setItem(TOKEN_KEY, token);
      }
    } catch {
      // Storage is blocked: the login still works, it just will not survive a reload.
    }
  }
}
