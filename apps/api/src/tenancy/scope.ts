import { SetMetadata } from '@nestjs/common';
import type { Role } from '@amplify/db';

/**
 * Who a route serves. Every route has exactly one scope (docs/ARCHITECTURE.md section 6):
 *
 * - `org` (the default, no decorator): tenant data. The path must contain `:orgId`; the caller
 *   must belong to that organisation, or the answer is 404.
 * - `user`: the signed-in user's own data across organisations, such as their organisation list.
 * - `public`: no sign-in and no tenant data, such as the health check.
 *
 * Organisation routes also declare the lowest role that may use them, with @RequireRole.
 * The tenant isolation harness (apps/api/test/isolation) checks every route against its scope
 * and fails on an organisation route without a role.
 */
export type RouteScope = 'org' | 'user' | 'public';

export const SCOPE_KEY = 'amplify:scope';

/** A route that needs no sign-in and holds no tenant data. */
export const Public = () => SetMetadata(SCOPE_KEY, 'public' satisfies RouteScope);

/** A route for the signed-in user's own data, before or across organisations. */
export const UserScoped = () => SetMetadata(SCOPE_KEY, 'user' satisfies RouteScope);

export const ROLE_KEY = 'amplify:role';

/**
 * The lowest role that may use an organisation route (P0-15). Higher roles pass too:
 * reviewer, then editor, then admin, then owner.
 */
export const RequireRole = (role: Role) => SetMetadata(ROLE_KEY, role);
