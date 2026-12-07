// The database package: the Prisma schema and migrations (in ../prisma) and the client.
// Only modules in packages/core use it, and each module reads and writes only its own tables
// (docs/ARCHITECTURE.md section 3).
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';

export { Prisma, PrismaClient } from './generated/prisma/client.js';
export type {
  Audience,
  AuditEvent,
  AutonomyPause,
  AutonomySetting,
  BrainReview,
  Brand,
  BrandKit,
  ContentItem,
  Cycle,
  CycleIdea,
  Fact,
  Invitation,
  Membership,
  Organization,
  StrategyPlan,
  User,
} from './generated/prisma/client.js';
export {
  ActorType,
  AutonomyFeature,
  BrainSection,
  ContentFormat,
  ContentStatus,
  CycleSource,
  CycleState,
  FactSource,
  Locale,
  OrganizationKind,
  PlanSource,
  PlanStatus,
  Platform,
  Register,
  Role,
} from './generated/prisma/enums.js';
export { withTenant, withUser } from './tenant.js';
export { DEMO, seedDemo } from './seed.js';
export type { SeedSummary } from './seed.js';
export { LOCAL_DATABASE_URL, databaseUrl } from './local-database.js';
export { checkDatabase } from './check-database.js';
export { JOB_NAMES, createJobQueue } from './queue.js';
export type {
  JobHandler,
  JobName,
  JobPayloads,
  JobQueue,
  JobQueueOptions,
  SendOptions,
} from './queue.js';
export type { TenantContext, TenantTx } from './tenant.js';

/** A Prisma client over the node-postgres driver for the given connection string. */
export function createDbClient(connectionString: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}
