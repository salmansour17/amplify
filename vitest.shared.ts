import { fileURLToPath } from 'node:url';

const packagesDir = fileURLToPath(new URL('./packages', import.meta.url));

/**
 * Tests and the web build import sibling packages from source, so nothing has to be built first.
 * Node at runtime still uses each package's compiled `dist`.
 */
export const workspaceAlias = [
  { find: /^@amplify\/([a-z-]+)$/, replacement: `${packagesDir}/$1/src/index.ts` },
];
