import type { Prisma, PrismaClient } from './generated/prisma/client.js';

/** A transaction client whose queries are limited by row-level security to one tenant. */
export type TenantTx = Prisma.TransactionClient;

/** Who a request acts for. The organisation is the tenant; the user is who is signed in. */
export interface TenantContext {
  orgId: string;
  userId: string | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function checkId(name: string, value: string | null): string {
  if (value !== null && !UUID.test(value)) throw new Error(`${name} must be a UUID`);
  return value ?? '';
}

/**
 * Runs `work` in one transaction as the application role, with the tenant set, so Postgres
 * row-level security shows and accepts only that organisation's rows (migration
 * 20261206150000_row_level_security). Every request that touches tenant data goes through here.
 */
export async function withTenant<T>(
  db: PrismaClient,
  context: TenantContext,
  work: (tx: TenantTx) => Promise<T>,
): Promise<T> {
  const orgId = checkId('orgId', context.orgId);
  const userId = checkId('userId', context.userId);
  return await db.$transaction(async (tx) => {
    await setScope(tx, orgId, userId);
    return work(tx);
  });
}

/**
 * Runs `work` for a signed-in user before an organisation is chosen. Only the user's own row,
 * memberships and organisations are visible; tenant tables such as brands show nothing.
 */
export async function withUser<T>(
  db: PrismaClient,
  userId: string,
  work: (tx: TenantTx) => Promise<T>,
): Promise<T> {
  const user = checkId('userId', userId);
  return await db.$transaction(async (tx) => {
    await setScope(tx, '', user);
    return work(tx);
  });
}

async function setScope(tx: TenantTx, orgId: string, userId: string): Promise<void> {
  // The third argument `true` makes both settings, and the role, end with the transaction.
  await tx.$queryRaw`SELECT set_config('app.org_id', ${orgId}, true), set_config('app.user_id', ${userId}, true)`;
  await tx.$executeRawUnsafe('SET LOCAL ROLE amplify_app');
}
