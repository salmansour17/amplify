import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { Inject, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { PrismaClient, TenantContext } from '@amplify/db';
import { withUser } from '@amplify/db';
import type { Authenticator } from './authenticator.js';
import { AUTHENTICATOR } from './authenticator.js';
import { DB } from './db.js';
import type { RouteScope } from './scope.js';
import { SCOPE_KEY } from './scope.js';

/** The parts of an HTTP request the guard reads and writes. */
export interface TenancyRequest {
  headers: Record<string, string | string[] | undefined>;
  params: Record<string, string | undefined>;
  caller?: { userId: string };
  tenant?: TenantContext;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Runs before every route. Signs the caller in and, for organisation routes, checks that they
 * belong to the organisation in the path. Someone who does not belong gets 404, the same answer
 * as for an organisation that does not exist, so ids reveal nothing (ADR 4).
 */
@Injectable()
export class TenancyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(AUTHENTICATOR) private readonly authenticator: Authenticator,
    @Inject(DB) private readonly db: PrismaClient,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const scope =
      this.reflector.getAllAndOverride<RouteScope | undefined>(SCOPE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? 'org';
    if (scope === 'public') return true;

    const request = context.switchToHttp().getRequest<TenancyRequest>();
    const authorization = request.headers.authorization;
    const caller = await this.authenticator.authenticate(
      typeof authorization === 'string' ? authorization : undefined,
    );
    if (!caller) throw new UnauthorizedException();
    request.caller = caller;
    if (scope === 'user') return true;

    const orgId = request.params.orgId;
    if (!orgId || !UUID.test(orgId)) throw new NotFoundException();
    const member = await withUser(this.db, caller.userId, (tx) =>
      tx.membership.findFirst({ where: { orgId, userId: caller.userId }, select: { id: true } }),
    );
    if (!member) throw new NotFoundException();
    request.tenant = { orgId, userId: caller.userId };
    return true;
  }
}
