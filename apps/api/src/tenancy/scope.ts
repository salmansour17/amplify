import { SetMetadata } from '@nestjs/common';

/**
 * Who a route serves. Every route has exactly one scope (docs/ARCHITECTURE.md section 6):
 *
 * - `org` (the default, no decorator): tenant data. The path must contain `:orgId`; the caller
 *   must belong to that organisation, or the answer is 404.
 * - `user`: the signed-in user's own data across organisations, such as their organisation list.
 * - `public`: no sign-in and no tenant data, such as the health check.
 *
 * The tenant isolation harness (apps/api/test/isolation) checks every route against its scope.
 */
export type RouteScope = 'org' | 'user' | 'public';

export const SCOPE_KEY = 'amplify:scope';

/** A route that needs no sign-in and holds no tenant data. */
export const Public = () => SetMetadata(SCOPE_KEY, 'public' satisfies RouteScope);

/** A route for the signed-in user's own data, before or across organisations. */
export const UserScoped = () => SetMetadata(SCOPE_KEY, 'user' satisfies RouteScope);
