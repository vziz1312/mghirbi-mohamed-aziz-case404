export type Role = 'USER' | 'ADMIN';

/** The account, as the API shows it. There is no password field, ever. */
export interface User {
  id: number;
  username: string;
  email: string;
  role: Role;
  createdAt: string;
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
