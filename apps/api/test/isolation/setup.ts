import type { INestApplication, ModuleMetadata } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { PrismaClient } from '@amplify/db';
import { DEMO, seedDemo } from '@amplify/db';
import { configureApp } from '../../src/app.module.js';
import type { Authenticator, Caller } from '../../src/tenancy/index.js';
import { AUTHENTICATOR, DB } from '../../src/tenancy/index.js';
import type { IsolationFixture } from './harness.js';

const TEST_PREFIX = 'Bearer test-user:';

/** Signs a request in as the user named in its header. Test only: P0-14 brings real sign-in. */
class TestAuthenticator implements Authenticator {
  authenticate(authorization: string | undefined): Promise<Caller | null> {
    if (!authorization?.startsWith(TEST_PREFIX)) return Promise.resolve(null);
    return Promise.resolve({ userId: authorization.slice(TEST_PREFIX.length) });
  }
}

/**
 * Starts the app on a free port, plus the module discovery the harness uses. Sign-in is the test
 * authenticator unless another one is given (built from the app's database client).
 */
export async function startApp(
  metadata: ModuleMetadata,
  authenticator: (db: PrismaClient) => Authenticator = () => new TestAuthenticator(),
): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    ...metadata,
    imports: [...(metadata.imports ?? []), DiscoveryModule],
  })
    .overrideProvider(AUTHENTICATOR)
    .useFactory({ factory: authenticator, inject: [DB] })
    .compile();
  const app = configureApp(moduleRef.createNestApplication());
  app.useLogger(false);
  await app.listen(0, '127.0.0.1');
  return app;
}

/**
 * The demo data (P0-12) as the two sides: the demo agency is the victim, the demo business the
 * attacker. Add an entry to `params` for every new path parameter, from the agency's data.
 */
export function demoFixture(app: INestApplication): IsolationFixture {
  const db = app.get<PrismaClient>(DB);
  const [agencyOwner, , , businessOwner] = DEMO.users;
  return {
    victim: {
      orgId: DEMO.agency.id,
      memberId: agencyOwner.id,
      // The agency's editor: a member any admin may change or remove.
      params: {
        // The example café: the demo facts and audiences belong to it.
        brandId: DEMO.agency.brands[1].id,
        memberId: DEMO.users[1].memberships[0].id,
        invitationId: DEMO.invitations[0].id,
        factId: DEMO.facts[0].id,
        audienceId: DEMO.audiences[0].id,
        section: 'voice',
        month: '2026-12',
      },
    },
    attacker: {
      orgId: DEMO.business.id,
      memberId: businessOwner.id,
      params: {
        brandId: DEMO.business.brands[0].id,
        memberId: DEMO.users[3].memberships[0].id,
        invitationId: DEMO.invitations[1].id,
        section: 'voice',
        month: '2026-12',
      },
    },
    authorization: (userId) => `${TEST_PREFIX}${userId}`,
    reset: async () => {
      await seedDemo(db);
      // A plan for the agency's month, so the plan routes have something to act on.
      await db.strategyPlan.create({
        data: {
          orgId: DEMO.agency.id,
          brandId: DEMO.agency.brands[1].id,
          month: new Date('2026-12-01'),
          source: 'demo',
          plan: {
            summary: 'x',
            goals: [],
            pillars: [],
            channels: [],
            keyDates: [],
            dataRequests: [],
          },
        },
      });
    },
  };
}
