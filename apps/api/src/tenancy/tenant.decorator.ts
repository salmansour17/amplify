import type { ExecutionContext } from '@nestjs/common';
import { createParamDecorator } from '@nestjs/common';
import type { TenantContext } from '@amplify/db';
import type { TenancyRequest } from './tenancy.guard.js';

/**
 * The tenant of an organisation route, set by TenancyGuard after it checked the membership.
 * Pass it to withTenant from @amplify/db for every query, so row-level security applies.
 */
export const Tenant = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const tenant = context.switchToHttp().getRequest<TenancyRequest>().tenant;
  if (!tenant) throw new Error('@Tenant() used on a route that is not organisation scoped');
  return tenant satisfies TenantContext;
});

/** The caller's role in the current organisation, set by TenancyGuard. */
export const MemberRole = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const role = context.switchToHttp().getRequest<TenancyRequest>().role;
  if (!role) throw new Error('@MemberRole() used on a route that is not organisation scoped');
  return role;
});
