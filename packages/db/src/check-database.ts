import type { PrismaClient } from './generated/prisma/client.js';

/**
 * What the app needs from the role it connects as (docs/ARCHITECTURE.md section 6), checked on a
 * migrated database: it must pass row-level security for the system paths (sign-up, new
 * organisations, invitations, the audit log of sign-ins, the seed), switch to amplify_app for
 * tenant work, and create the job queue's schema. On Supabase the postgres role does all three;
 * another host might not. Returns the problems, or none.
 */
export async function checkDatabase(db: PrismaClient): Promise<string[]> {
  const [role] = await db.$queryRaw<
    { name: string; superuser: boolean; bypass: boolean; member: boolean; create: boolean }[]
  >`
    SELECT current_user AS name, r.rolsuper AS superuser, r.rolbypassrls AS bypass,
      pg_has_role(current_user, 'amplify_app', 'MEMBER') AS member,
      has_database_privilege(current_database(), 'CREATE') AS create
    FROM pg_roles r WHERE r.rolname = current_user`;
  if (!role) return ['Could not read the connecting role'];

  const problems: string[] = [];
  if (!role.superuser && !role.bypass) {
    problems.push(
      `${role.name} cannot bypass row-level security, so sign-up and other system paths would fail`,
    );
  }
  if (!role.member) {
    problems.push(`${role.name} cannot switch to amplify_app; run the migrations as this role`);
  } else {
    try {
      await db.$transaction(async (tx) => {
        await tx.$executeRaw`SET LOCAL ROLE amplify_app`;
      });
    } catch {
      problems.push(`${role.name} is a member of amplify_app but SET ROLE failed`);
    }
  }
  if (!role.create) {
    problems.push(`${role.name} cannot create schemas, so the job queue cannot install itself`);
  }
  return problems;
}
