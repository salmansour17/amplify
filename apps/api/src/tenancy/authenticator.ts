/** The signed-in caller, as the authenticator proved it. */
export interface Caller {
  userId: string;
}

/**
 * Turns a request's Authorization header into a caller, or null when it proves nothing.
 * Supabase Auth JWT verification plugs in here in P0-14 (the `identity` interface, ADR 2).
 */
export interface Authenticator {
  authenticate(authorization: string | undefined): Promise<Caller | null>;
}

export const AUTHENTICATOR = Symbol('AUTHENTICATOR');

/** Until sign-in exists (P0-14), nobody is signed in: every non-public route answers 401. */
export class NoSignInYet implements Authenticator {
  authenticate(): Promise<Caller | null> {
    return Promise.resolve(null);
  }
}
