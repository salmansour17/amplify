import type { OnApplicationShutdown } from '@nestjs/common';
import { Inject, Injectable } from '@nestjs/common';
import type { PrismaClient } from '@amplify/db';
import { createDbClient, databaseUrl } from '@amplify/db';

/** Injection token for the shared Prisma client. Prisma connects on the first query. */
export const DB = Symbol('DB');

export const dbProvider = {
  provide: DB,
  useFactory: (): PrismaClient => createDbClient(databaseUrl()),
};

/** Closes the database connection pool when the app stops. */
@Injectable()
export class DbShutdown implements OnApplicationShutdown {
  constructor(@Inject(DB) private readonly db: PrismaClient) {}

  async onApplicationShutdown(): Promise<void> {
    await this.db.$disconnect();
  }
}
