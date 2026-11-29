import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Profile } from '../models/profile.model';

/** Talks to GET /api/users/me/profile: the account page data of the logged-in user. */
@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/users/me/profile';

  /**
   * Needs a token (the auth interceptor adds it). There is no user id in the URL: the server reads the
   * user from the token, so nobody can ask for someone else's profile. The page keeps the result in its
   * own signal; nothing is stored here.
   */
  get(): Observable<Profile> {
    return this.http.get<Profile>(this.url);
  }
}
