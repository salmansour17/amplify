// The tenant isolation harness (P0-13). It finds every route the app serves and calls each one
// as a user of another organisation. Organisation routes must answer 404 to that user, whether
// they use the other organisation's id in the path or their own id with the other organisation's
// resource ids. A route that is not declared public or user scoped must carry :orgId.
//
// Every organisation route must also declare the lowest role that may use it (P0-15). The harness
// sends an empty body, so a route must look up the ids in its path before it checks the body:
// otherwise every attack stops at 400 and a leak behind the check would go unseen.
//
// A new endpoint is covered without anyone writing a test for it. If it uses a path parameter
// the harness does not know, the harness fails and asks for a fixture.
import type { INestApplication } from '@nestjs/common';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import type { Role } from '@amplify/db';
import type { RouteScope } from '../../src/tenancy/index.js';
import { ROLE_KEY, SCOPE_KEY } from '../../src/tenancy/index.js';

export interface Route {
  method: string;
  path: string;
  scope: RouteScope;
  /** The lowest role allowed, for organisation routes. */
  role: Role | undefined;
  handler: string;
}

/** One organisation in the attack: its id, a member, and ids of its resources by path parameter. */
export interface Side {
  orgId: string;
  memberId: string;
  params: Record<string, string>;
}

export interface IsolationFixture {
  /** The organisation whose data must stay out of reach. */
  victim: Side;
  /** The organisation the attacking user belongs to. */
  attacker: Side;
  /** The Authorization header that signs a user in during tests. */
  authorization: (userId: string) => string;
  /** Restores the data before each route, in case an earlier call changed or deleted it. */
  reset: () => Promise<void>;
}

const PREFIX = 'api';

function joinPath(...parts: (string | undefined)[]): string {
  const joined = parts
    .flatMap((part) => (part ?? '').split('/'))
    .filter(Boolean)
    .join('/');
  return `/${joined}`;
}

/** Every route the app serves, with its scope, read from the controllers' metadata. */
export function listRoutes(app: INestApplication): Route[] {
  const discovery = app.get(DiscoveryService);
  const scanner = app.get(MetadataScanner);
  const reflector = app.get(Reflector);
  const routes: Route[] = [];

  for (const wrapper of discovery.getControllers()) {
    const controller = wrapper.metatype as (new (...args: never[]) => object) | null;
    if (!controller) continue;
    const prototype = controller.prototype as Record<string, unknown>;
    const base = Reflect.getMetadata(PATH_METADATA, controller) as string | string[] | undefined;
    for (const name of scanner.getAllMethodNames(prototype)) {
      const handler = prototype[name];
      if (typeof handler !== 'function') continue;
      const path = Reflect.getMetadata(PATH_METADATA, handler) as string | string[] | undefined;
      const method = Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod | undefined;
      if (path === undefined || method === undefined) continue;
      const scope =
        reflector.getAllAndOverride<RouteScope | undefined>(SCOPE_KEY, [handler, controller]) ??
        'org';
      const role = reflector.getAllAndOverride<Role | undefined>(ROLE_KEY, [handler, controller]);
      for (const basePath of [base].flat()) {
        for (const routePath of [path].flat()) {
          routes.push({
            method: RequestMethod[method],
            path: joinPath(PREFIX, basePath, routePath),
            scope,
            role,
            handler: `${controller.name}.${name}`,
          });
        }
      }
    }
  }
  return routes.sort((a, b) => `${a.path} ${a.method}`.localeCompare(`${b.path} ${b.method}`));
}

function paramsOf(path: string): string[] {
  return [...path.matchAll(/:(\w+)/g)].map((match) => match[1] ?? '');
}

function fill(path: string, params: Record<string, string>): string {
  return path.replace(/:(\w+)/g, (_, name: string) => params[name] ?? `:${name}`);
}

/**
 * Calls every route as the fixture describes and returns what went wrong, one line per problem.
 * An empty list means every organisation route kept the victim's data out of reach.
 */
export async function checkIsolation(
  app: INestApplication,
  fixture: IsolationFixture,
): Promise<string[]> {
  const base = await app.getUrl();
  const problems: string[] = [];

  async function call(method: string, path: string, userId: string | null): Promise<number> {
    const hasBody = ['POST', 'PUT', 'PATCH'].includes(method);
    const headers: Record<string, string> = hasBody ? { 'content-type': 'application/json' } : {};
    if (userId) headers.authorization = fixture.authorization(userId);
    const response = await fetch(`${base}${path}`, {
      method,
      headers,
      ...(hasBody ? { body: '{}' } : {}),
    });
    await response.arrayBuffer();
    return response.status;
  }

  for (const route of listRoutes(app)) {
    const label = `${route.method} ${route.path} (${route.handler})`;
    if (route.scope === 'public') continue;

    if (route.scope === 'user') {
      const status = await call(route.method, route.path, null);
      if (status !== 401)
        problems.push(`${label}: answers ${String(status)} without sign-in, expected 401`);
      continue;
    }

    const params = paramsOf(route.path);
    if (!params.includes('orgId')) {
      problems.push(
        `${label}: organisation route without :orgId; add it, or mark the route @UserScoped() or @Public()`,
      );
      continue;
    }
    if (!route.role) {
      problems.push(
        `${label}: declares no role; add @RequireRole() with the lowest role that may use it`,
      );
      continue;
    }
    const unknown = params.filter((name) => name !== 'orgId' && !(name in fixture.victim.params));
    if (unknown.length > 0) {
      problems.push(
        `${label}: no fixture for :${unknown.join(', :')}; add one to the isolation test`,
      );
      continue;
    }

    await fixture.reset();
    const victimPath = fill(route.path, { ...fixture.victim.params, orgId: fixture.victim.orgId });
    const crossPath = fill(route.path, { ...fixture.victim.params, orgId: fixture.attacker.orgId });

    const anonymous = await call(route.method, victimPath, null);
    if (anonymous !== 401)
      problems.push(`${label}: answers ${String(anonymous)} without sign-in, expected 401`);

    const foreign = await call(route.method, victimPath, fixture.attacker.memberId);
    if (foreign !== 404) {
      problems.push(
        `${label}: another organisation's user got ${String(foreign)} on the victim's path, expected 404`,
      );
    }

    if (params.length > 1) {
      const cross = await call(route.method, crossPath, fixture.attacker.memberId);
      if (cross !== 404) {
        problems.push(
          `${label}: with their own :orgId and the victim's ids, another organisation's user got ${String(cross)}, expected 404`,
        );
      }
    }

    // Last, so a destructive route cannot hide a leak above: the rightful member must not get
    // 404, or the checks above prove nothing.
    await fixture.reset();
    const own = await call(route.method, victimPath, fixture.victim.memberId);
    if (own === 404) {
      problems.push(
        `${label}: a member of the organisation also got 404, so the checks prove nothing; fix the route or the fixture`,
      );
    }
  }
  return problems;
}
