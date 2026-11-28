import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, switchMap, tap } from 'rxjs';
import { AuthResponse, LoginInput, RegisterInput, User } from '../models/auth.model';

const TOKEN_KEY = 'case404.token';

/**
 * Who is logged in. The token is the proof of login; the user is who owns it.
 * Same pattern as CaseService: private writable signals, read-only ones exposed.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/auth';

  private readonly _token = signal<string | null>(this.readToken());
  private readonly _user = signal<User | null>(null);

  readonly token = this._token.asReadonly();
  readonly currentUser = this._user.asReadonly();
  readonly isLoggedIn = computed(() => this._token() !== null);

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

  logout(): void {
    this.saveToken(null);
    this._token.set(null);
    this._user.set(null);
  }

  private restoreUser(): void {
    const headers = new HttpHeaders({ Authorization: `Bearer ${this._token()}` });
    this.http.get<User>(`${this.url}/me`, { headers }).subscribe({
      next: (user) => this._user.set(user),
      error: (err) => {
        // 401 = the token is expired or invalid: forget it. Any other error
        // (API down) keeps the token so the user is not logged out for nothing.
        if (err instanceof HttpErrorResponse && err.status === 401) {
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
