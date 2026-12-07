/**
 * The allowed dependencies between domain modules and between workspaces.
 *
 * MODULES must match the module table in docs/ARCHITECTURE.md section 3; a test compares them.
 * To let one module use another, change the table in the architecture first, then this file.
 */

export const MODULES = {
  identity: [],
  brands: ['identity'],
  onboarding: ['brands', 'research'],
  research: ['brands'],
  strategy: ['brands', 'research', 'analytics'],
  cycles: ['brands', 'strategy', 'research', 'content'],
  content: ['brands'],
  approvals: ['content', 'identity'],
  scheduling: ['content', 'approvals', 'channels'],
  channels: [],
  briefings: ['cycles', 'approvals', 'scheduling', 'analytics', 'leads'],
  analytics: ['channels'],
  competitors: ['brands', 'research'],
  leads: ['brands', 'channels'],
  email: ['brands', 'content', 'leads'],
  ads: ['channels', 'analytics'],
  opportunities: ['research', 'competitors', 'analytics', 'strategy'],
  autonomy: ['identity'],
  billing: ['identity'],
  audit: [],
} as const satisfies Record<string, readonly string[]>;

export type ModuleName = keyof typeof MODULES;

/** Modules every other module may import, because everything writes to them. */
export const OPEN_TO_ALL: readonly ModuleName[] = ['audit'];

/**
 * Which workspaces each workspace may import. The web app never imports server code
 * (core, db, agents, integrations), and no package imports an app.
 */
export const WORKSPACES: Record<string, readonly string[]> = {
  '@amplify/shared': [],
  '@amplify/db': ['@amplify/shared'],
  '@amplify/agents': ['@amplify/shared'],
  '@amplify/integrations': ['@amplify/shared'],
  '@amplify/ui': ['@amplify/shared'],
  '@amplify/core': ['@amplify/shared', '@amplify/db', '@amplify/agents', '@amplify/integrations'],
  '@amplify/api': [
    '@amplify/shared',
    '@amplify/db',
    '@amplify/core',
    '@amplify/agents',
    '@amplify/integrations',
  ],
  '@amplify/worker': [
    '@amplify/shared',
    '@amplify/db',
    '@amplify/core',
    '@amplify/agents',
    '@amplify/integrations',
  ],
  '@amplify/web': ['@amplify/shared', '@amplify/ui'],
  '@amplify/repo-tests': [],
};

/**
 * The only subpaths a workspace may import, and who may. `@amplify/shared/server` holds Node-only
 * helpers (logs, request context, Sentry; P0-21), so the web app must never import it.
 */
export const SUBPATHS: Record<string, readonly string[]> = {
  '@amplify/shared/server': ['@amplify/api', '@amplify/worker'],
};
