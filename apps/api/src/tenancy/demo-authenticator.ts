import type { PrismaClient } from '@amplify/db';
import type { Authenticator, Caller } from './authenticator.js';

/** Demo users are the seeded ones: their emails end in the reserved `.example` domain. */
const DEMO_EMAIL = /^[a-z0-9._+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.example$/;

/**
 * Demo sign-in for local demos only (ADR 17). The token is `demo:<email>` for a seeded demo user
 * (an `.example` email already in the users table); nothing else signs in, and no user is
 * created. `demoSignInEnabled` keeps it off in production and whenever Supabase is configured.
 */
export class DemoAuthenticator implements Authenticator {
  constructor(private readonly db: PrismaClient) {}

  async authenticate(authorization: string | undefined): Promise<Caller | null> {
    const match = /^Bearer demo:(\S+)$/.exec(authorization ?? '');
    const email = match?.[1]?.toLowerCase();
    if (!email || !DEMO_EMAIL.test(email)) return null;
    const user = await this.db.user.findUnique({ where: { email }, select: { id: true } });
    return user ? { userId: user.id } : null;
  }
}

/** On only when asked for, outside production, and with no real sign-in configured. */
export function demoSignInEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.DEMO_SIGN_IN === 'true' && env.NODE_ENV !== 'production' && !env.SUPABASE_URL?.trim();
}
