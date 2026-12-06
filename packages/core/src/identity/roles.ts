import type { Role } from '@amplify/db';

/**
 * Roles from least to most access (docs/ARCHITECTURE.md section 9). Each includes the ones before:
 *
 * - `reviewer`: a client or colleague who reads and approves.
 * - `editor`: does the marketing work: brand brain, cycles, drafts.
 * - `admin`: also manages the organisation and its members, except owners.
 * - `owner`: also manages owners, billing and the organisation's existence.
 */
export const ROLES = ['reviewer', 'editor', 'admin', 'owner'] as const satisfies readonly Role[];

/** True when `role` gives at least the access of `minimum`. */
export function roleAtLeast(role: Role, minimum: Role): boolean {
  return ROLES.indexOf(role) >= ROLES.indexOf(minimum);
}
