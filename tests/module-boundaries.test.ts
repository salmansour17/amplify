import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  checkCoreModules,
  checkWorkspaces,
  findCycle,
  parseArchitectureModules,
} from './boundaries/check.ts';
import { REPO_ROOT, readSources, readWorkspaces } from './boundaries/load.ts';
import { MODULES, OPEN_TO_ALL } from './boundaries/rules.ts';

// The real repository. A failure here names the file, the import and the rule it breaks.
describe('module boundaries', () => {
  it('core modules import each other only through index.ts and only as allowed', () => {
    expect(checkCoreModules(readSources(join(REPO_ROOT, 'packages/core/src')))).toEqual([]);
  });

  it('workspaces import only the workspaces they are allowed to, and declare them', () => {
    expect(checkWorkspaces(readWorkspaces())).toEqual([]);
  });

  it('the rules match the module table in docs/ARCHITECTURE.md section 3', () => {
    const doc = parseArchitectureModules(
      readFileSync(join(REPO_ROOT, 'docs/ARCHITECTURE.md'), 'utf8'),
    );
    const sorted = (list: readonly string[]) => [...list].sort();
    const fromDoc = Object.fromEntries(
      [...doc.modules].map(([name, deps]) => [name, sorted(deps)]),
    );
    const fromRules = Object.fromEntries(
      Object.entries(MODULES).map(([name, deps]) => [name, sorted(deps)]),
    );
    expect(fromRules).toEqual(fromDoc);
    expect(sorted(OPEN_TO_ALL)).toEqual(sorted(doc.openToAll));
  });

  it('the allowed module graph has no cycles', () => {
    expect(findCycle(new Map(Object.entries(MODULES)))).toBeUndefined();
  });
});
