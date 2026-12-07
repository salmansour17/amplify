import { Global, Logger, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import type { PrismaClient } from '@amplify/db';
import type { Authenticator } from './authenticator.js';
import { AUTHENTICATOR, NoSignInYet } from './authenticator.js';
import { DemoAuthenticator, demoSignInEnabled } from './demo-authenticator.js';
import { DB, DbShutdown, dbProvider } from './db.js';
import { SupabaseAuthenticator, supabaseAuthOptions } from './supabase-authenticator.js';
import { TenancyGuard } from './tenancy.guard.js';

/**
 * Supabase sign-in when SUPABASE_URL is set; demo sign-in for local demos when DEMO_SIGN_IN is
 * true (ADR 17); otherwise nobody can sign in (every route but public answers 401).
 */
function authenticatorFor(db: PrismaClient): Authenticator {
  const projectUrl = process.env.SUPABASE_URL;
  if (demoSignInEnabled()) {
    new Logger('Auth').warn(
      'Demo sign-in is on: seeded .example users sign in without a password.',
    );
    return new DemoAuthenticator(db);
  }
  if (!projectUrl) {
    new Logger('Auth').warn('SUPABASE_URL is not set, so nobody can sign in. See .env.example.');
    return new NoSignInYet();
  }
  return new SupabaseAuthenticator(supabaseAuthOptions(projectUrl, db));
}

/** The database client, the authenticator and the guard that runs before every route. */
@Global()
@Module({
  providers: [
    dbProvider,
    DbShutdown,
    { provide: AUTHENTICATOR, useFactory: authenticatorFor, inject: [DB] },
    { provide: APP_GUARD, useClass: TenancyGuard },
  ],
  exports: [DB],
})
export class TenancyModule {}
