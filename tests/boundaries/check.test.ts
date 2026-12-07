import { describe, expect, it } from 'vitest';
import {
  checkCoreModules,
  checkWorkspaces,
  findCycle,
  importsOf,
  type Workspace,
} from './check.ts';

const core = (files: Record<string, string>) => checkCoreModules(new Map(Object.entries(files)));
const reasons = (files: Record<string, string>) => core(files).map((violation) => violation.reason);

describe('importsOf', () => {
  it('finds static, type-only, re-export, dynamic and require imports', () => {
    const source = [
      "import { a } from './a.js';",
      "import type { B } from './b.js';",
      "export * from './c.js';",
      "const d = await import('./d.js');",
      "const e = require('./e.js');",
    ].join('\n');
    expect(importsOf(source)).toEqual(['./a.js', './b.js', './c.js', './d.js', './e.js']);
  });
});

describe('checkCoreModules', () => {
  it('allows an import the architecture table permits, through index.ts', () => {
    expect(
      core({
        'identity/index.ts': 'export const x = 1;',
        'brands/index.ts': "import { x } from '../identity/index.js';",
      }),
    ).toEqual([]);
  });

  it('allows imports inside one module and the package index re-exporting modules', () => {
    expect(
      core({
        'index.ts': "export * from './brands/index.js';",
        'brands/index.ts': "export * from './facts/ledger.js';",
        'brands/facts/ledger.ts': "import { y } from '../voice.js';",
      }),
    ).toEqual([]);
  });

  it('lets every module write to audit', () => {
    expect(core({ 'content/service.ts': "import { record } from '../audit/index.js';" })).toEqual(
      [],
    );
  });

  it('rejects a dependency the table does not allow', () => {
    expect(reasons({ 'identity/index.ts': "import { b } from '../brands/index.js';" })).toEqual([
      '"identity" may not depend on "brands" (docs/ARCHITECTURE.md section 3)',
    ]);
  });

  it('rejects a type-only import the table does not allow', () => {
    expect(
      reasons({ 'content/x.ts': "import type { Cycle } from '../cycles/index.js';" }),
    ).toHaveLength(1);
  });

  it('rejects reaching inside another module', () => {
    expect(
      reasons({ 'brands/index.ts': "import { u } from '../identity/users/repo.js';" }),
    ).toEqual(['"brands" reaches inside "identity"; import "identity/index.js" instead']);
  });

  it('rejects importing a module folder without index.js', () => {
    expect(reasons({ 'brands/index.ts': "import { u } from '../identity';" })).toEqual([
      'import "identity/index.js", not the bare folder',
    ]);
  });

  it('rejects a module importing the core package index or core by name', () => {
    expect(reasons({ 'brands/a.ts': "import { x } from '../index.js';" })).toEqual([
      'modules must not import the core package index',
    ]);
    expect(reasons({ 'brands/a.ts': "import { x } from '@amplify/core';" })).toEqual([
      'core must not import itself by package name',
    ]);
  });

  it('rejects folders that are not modules and loose files at the top', () => {
    expect(reasons({ 'helpers/date.ts': '' })).toEqual([
      '"helpers" is not a module in docs/ARCHITECTURE.md section 3',
    ]);
    expect(reasons({ 'utils.ts': '' })).toEqual([
      'only index.ts may sit at the top of packages/core/src; put code in a module',
    ]);
  });

  it('rejects imports that leave packages/core/src', () => {
    expect(reasons({ 'brands/a.ts': "import { x } from '../../../db/src/index.js';" })).toEqual([
      'imports from outside packages/core/src',
    ]);
  });
});

describe('findCycle', () => {
  it('finds a cycle and returns its path', () => {
    const edges = new Map([
      ['a', ['b']],
      ['b', ['c']],
      ['c', ['a']],
    ]);
    expect(findCycle(edges)).toEqual(['a', 'b', 'c', 'a']);
  });

  it('returns undefined for a graph without cycles', () => {
    expect(
      findCycle(
        new Map([
          ['a', ['b']],
          ['b', []],
        ]),
      ),
    ).toBeUndefined();
  });
});

describe('checkWorkspaces', () => {
  const workspace = (name: string, declared: string[], source: string): Workspace => ({
    name,
    declared: new Set(declared),
    files: new Map([['index.ts', source]]),
  });

  it('allows a declared, permitted import', () => {
    expect(
      checkWorkspaces([
        workspace('@amplify/web', ['@amplify/shared'], "import '@amplify/shared';"),
      ]),
    ).toEqual([]);
  });

  it('keeps server code out of the web app', () => {
    const [violation] = checkWorkspaces([
      workspace('@amplify/web', ['@amplify/core'], "import { x } from '@amplify/core';"),
    ]);
    expect(violation?.reason).toBe('@amplify/web may not import @amplify/core');
  });

  it('stops a package importing an app', () => {
    const [violation] = checkWorkspaces([
      workspace('@amplify/shared', [], "import { x } from '@amplify/api';"),
    ]);
    expect(violation?.reason).toBe('@amplify/shared may not import @amplify/api');
  });

  it('requires the import to be declared in package.json', () => {
    const [violation] = checkWorkspaces([
      workspace('@amplify/core', [], "import { x } from '@amplify/agents';"),
    ]);
    expect(violation?.reason).toBe('@amplify/agents is not declared in package.json');
  });

  it('rejects subpath imports and relative imports across workspaces', () => {
    const results = checkWorkspaces([
      workspace(
        '@amplify/api',
        ['@amplify/core'],
        "import { x } from '@amplify/core/src/brands/index.js';",
      ),
      workspace('@amplify/api', [], "import { x } from '../../../packages/core/src/index.js';"),
    ]).map((violation) => violation.reason);
    expect(results).toEqual([
      'import @amplify/core from its entry point, not a subpath',
      'relative import leaves the workspace; import the package by name',
    ]);
  });

  it('allows only the listed subpaths, and only to the listed workspaces', () => {
    const results = checkWorkspaces([
      workspace('@amplify/api', ['@amplify/shared'], "import { x } from '@amplify/shared/server';"),
      workspace('@amplify/web', ['@amplify/shared'], "import { x } from '@amplify/shared/server';"),
    ]).map((violation) => `${violation.file}: ${violation.reason}`);
    expect(results).toEqual([
      expect.stringMatching(/^@amplify\/web: .*import @amplify\/shared from its entry point/),
    ]);
  });
});
