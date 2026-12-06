import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AUTHENTICATOR, NoSignInYet } from './authenticator.js';
import { DB, DbShutdown, dbProvider } from './db.js';
import { TenancyGuard } from './tenancy.guard.js';

/** The database client, the authenticator and the guard that runs before every route. */
@Global()
@Module({
  providers: [
    dbProvider,
    DbShutdown,
    { provide: AUTHENTICATOR, useClass: NoSignInYet },
    { provide: APP_GUARD, useClass: TenancyGuard },
  ],
  exports: [DB],
})
export class TenancyModule {}
