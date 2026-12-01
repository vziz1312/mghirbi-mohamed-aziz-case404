export type Role = 'USER' | 'ADMIN';

/** The account, as the API shows it. There is no password field, ever. */
export interface User {
  id: number;
  username: string;
  email: string;
  role: Role;
  createdAt: string;
  /** Optional name shown instead of the username. Absent or null = none. */
  displayName?: string | null;
  /** Key of a preset glyph (see avatar.ts). Absent or null = show the initial. */
  avatar?: string | null;
}

/** Body of PUT /api/users/me/profile: only these two fields exist, the server ignores anything else. */
export interface UpdateProfileInput {
  displayName: string | null;
  avatar: string | null;
}

/** Body of POST /api/auth/login. */
export interface LoginInput {
  username: string;
  password: string;
}

/** Body of POST /api/auth/register. */
export interface RegisterInput extends LoginInput {
  email: string;
}

/** Answer of a successful login: the JWT plus the user it belongs to. */
export interface AuthResponse {
  token: string;
  tokenType: string;
  expiresInSeconds: number;
  user: User;
}
