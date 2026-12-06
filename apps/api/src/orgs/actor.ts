import type { Role, TenantContext } from '@amplify/db';
import type { identity } from '@amplify/core';

/** The caller as core sees them: their user id and their role in the current organisation. */
export function actor(tenant: TenantContext, role: Role): identity.Actor {
  return { userId: tenant.userId ?? '', role };
}
