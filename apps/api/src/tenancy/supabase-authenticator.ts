import type { PrismaClient } from '@amplify/db';
import { audit } from '@amplify/core';
import type { JWTVerifyGetKey } from 'jose';
import { createRemoteJWKSet, errors, jwtVerify } from 'jose';
import type { Authenticator, Caller } from './authenticator.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Only asymmetric signatures: the API holds no secret that could forge a token. */
const ALGORITHMS = ['ES256', 'RS256', 'EdDSA'];

export interface SupabaseAuthOptions {
  /** The token issuer: `<project URL>/auth/v1`. */
  issuer: string;
  /** The project's public signing keys. */
  keys: JWTVerifyGetKey;
  /** Mirrors a newly seen Supabase user into our users table. */
  db: PrismaClient;
}

/** Options for a Supabase project URL, with its signing keys fetched (and cached) from JWKS. */
export function supabaseAuthOptions(projectUrl: string, db: PrismaClient): SupabaseAuthOptions {
  const issuer = `${projectUrl.replace(/\/+$/, '')}/auth/v1`;
  return {
    issuer,
    keys: createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`)),
    db,
  };
}

/**
 * Signs a request in from a Supabase Auth access token (P0-14). The token must be a bearer
 * token, signed by one of the project's signing keys with an asymmetric algorithm, issued by the
 * project, for signed-in users (`authenticated`), unexpired, with a UUID subject and an email.
 * Anything else is no caller, so the guard answers 401.
 *
 * The project must use JWT signing keys (Supabase dashboard, JWT Keys), not the legacy shared
 * secret: with a shared secret, anyone holding it could forge tokens.
 */
export class SupabaseAuthenticator implements Authenticator {
  constructor(private readonly options: SupabaseAuthOptions) {}

  async authenticate(authorization: string | undefined): Promise<Caller | null> {
    const match = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(authorization ?? '');
    const token = match?.[1];
    if (!token) return null;

    let claims: { sub?: unknown; email?: unknown; session_id?: unknown; amr?: unknown };
    try {
      ({ payload: claims } = await jwtVerify(token, this.options.keys, {
        issuer: this.options.issuer,
        audience: 'authenticated',
        algorithms: ALGORITHMS,
        requiredClaims: ['sub', 'exp'],
      }));
    } catch (error) {
      if (error instanceof errors.JOSEError) return null;
      throw error; // Not a bad token: the keys could not be fetched. Let it surface as 500.
    }

    const { sub, email } = claims;
    if (typeof sub !== 'string' || !UUID.test(sub)) return null;
    if (typeof email !== 'string' || !email.includes('@')) return null;

    // A system path (outside withTenant): the first request after sign-up creates the user row,
    // keyed by the Supabase user id, and an email change in Supabase follows here.
    const normalised = email.toLowerCase();
    await this.options.db.user.upsert({
      where: { id: sub },
      create: { id: sub, email: normalised },
      update: { email: normalised },
    });
    await this.recordSignIn(sub, claims);
    return { userId: sub };
  }

  /** Session ids already recorded by this process, so most requests skip the database. */
  private readonly recordedSessions = new Set<string>();

  /**
   * Records the sign-in the first time a Supabase session is seen (P0-17). Supabase puts the
   * session id in `session_id` and how the person signed in (password, otp, oauth) in `amr`.
   */
  private async recordSignIn(userId: string, claims: { session_id?: unknown; amr?: unknown }) {
    const sessionId = claims.session_id;
    if (typeof sessionId !== 'string' || !UUID.test(sessionId)) return;
    if (this.recordedSessions.has(sessionId)) return;
    await audit.recordSignIn(this.options.db, { userId, sessionId, method: methodOf(claims.amr) });
    if (this.recordedSessions.size >= 10_000) this.recordedSessions.clear();
    this.recordedSessions.add(sessionId);
  }
}

/** The first sign-in method in Supabase's `amr` claim, such as "password" or "oauth". */
function methodOf(amr: unknown): string | null {
  if (!Array.isArray(amr)) return null;
  const first: unknown = amr[0];
  if (first && typeof first === 'object' && 'method' in first && typeof first.method === 'string') {
    return first.method.slice(0, 40);
  }
  return null;
}
