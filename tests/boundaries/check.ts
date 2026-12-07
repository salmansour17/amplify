import { posix } from 'node:path';
import ts from 'typescript';
import { MODULES, OPEN_TO_ALL, SUBPATHS, WORKSPACES, type ModuleName } from './rules.ts';

/** Source files keyed by a forward-slash path relative to the directory being checked. */
export type SourceFiles = ReadonlyMap<string, string>;

export interface Violation {
  file: string;
  specifier: string;
  reason: string;
}

const SOURCE_EXTENSION = /\.(?:[cm]?[jt]sx?)$/;

/** Every module specifier in a file: imports, re-exports, `import type`, dynamic `import()`, `require`. */
export function importsOf(source: string): string[] {
  return ts.preProcessFile(source, true, true).importedFiles.map((ref) => ref.fileName);
}

function isModuleName(name: string | undefined): name is ModuleName {
  return name !== undefined && Object.hasOwn(MODULES, name);
}

function mayImport(from: ModuleName, to: ModuleName): boolean {
  return OPEN_TO_ALL.includes(to) || (MODULES[from] as readonly string[]).includes(to);
}

/**
 * Checks `packages/core/src`. Paths in `files` are relative to that folder,
 * for example `brands/index.ts` or `brands/facts/ledger.ts`.
 */
export function checkCoreModules(files: SourceFiles): Violation[] {
  const violations: Violation[] = [];
  const edges = new Map<ModuleName, Set<ModuleName>>();

  for (const [file, source] of files) {
    const segments = file.split('/');
    const isRootFile = segments.length === 1;
    const owner = segments[0];

    if (!isRootFile && !isModuleName(owner)) {
      violations.push({
        file,
        specifier: '',
        reason: `"${String(owner)}" is not a module in docs/ARCHITECTURE.md section 3`,
      });
      continue;
    }
    if (isRootFile && file.replace(SOURCE_EXTENSION, '') !== 'index') {
      violations.push({
        file,
        specifier: '',
        reason: 'only index.ts may sit at the top of packages/core/src; put code in a module',
      });
      continue;
    }

    for (const specifier of importsOf(source)) {
      if (specifier === '@amplify/core' || specifier.startsWith('@amplify/core/')) {
        violations.push({ file, specifier, reason: 'core must not import itself by package name' });
        continue;
      }
      if (!specifier.startsWith('.')) continue;

      const target = posix.normalize(posix.join(posix.dirname(file), specifier));
      if (target.startsWith('..')) {
        violations.push({ file, specifier, reason: 'imports from outside packages/core/src' });
        continue;
      }
      const targetSegments = target.replace(SOURCE_EXTENSION, '').split('/');
      const targetModule = targetSegments[0];

      if (targetSegments.length === 1) {
        // The target is a top-level file: the package index, or a module folder imported as a directory.
        if (isModuleName(targetModule)) {
          violations.push({
            file,
            specifier,
            reason: `import "${targetModule}/index.js", not the bare folder`,
          });
        } else if (!isRootFile) {
          violations.push({
            file,
            specifier,
            reason: 'modules must not import the core package index',
          });
        }
        continue;
      }
      if (!isModuleName(targetModule)) {
        violations.push({ file, specifier, reason: `"${String(targetModule)}" is not a module` });
        continue;
      }
      if (isRootFile || targetModule === owner) {
        if (isRootFile && !(targetSegments.length === 2 && targetSegments[1] === 'index')) {
          violations.push({
            file,
            specifier,
            reason: `the package index may only re-export "${targetModule}/index"`,
          });
        }
        continue;
      }
      const from = owner as ModuleName;
      if (!(targetSegments.length === 2 && targetSegments[1] === 'index')) {
        violations.push({
          file,
          specifier,
          reason: `"${from}" reaches inside "${targetModule}"; import "${targetModule}/index.js" instead`,
        });
        continue;
      }
      if (!mayImport(from, targetModule)) {
        violations.push({
          file,
          specifier,
          reason: `"${from}" may not depend on "${targetModule}" (docs/ARCHITECTURE.md section 3)`,
        });
        continue;
      }
      let targets = edges.get(from);
      if (!targets) {
        targets = new Set();
        edges.set(from, targets);
      }
      targets.add(targetModule);
    }
  }

  const cycle = findCycle(edges);
  if (cycle) {
    violations.push({ file: '', specifier: '', reason: `module cycle: ${cycle.join(' -> ')}` });
  }
  return violations;
}

/** Returns one cycle in a directed graph as a list of nodes, first node repeated at the end. */
export function findCycle<T>(
  edges: ReadonlyMap<T, ReadonlySet<T> | readonly T[]>,
): T[] | undefined {
  const state = new Map<T, 'visiting' | 'done'>();
  const stack: T[] = [];

  const visit = (node: T): T[] | undefined => {
    if (state.get(node) === 'done') return undefined;
    if (state.get(node) === 'visiting') return [...stack.slice(stack.indexOf(node)), node];
    state.set(node, 'visiting');
    stack.push(node);
    for (const next of edges.get(node) ?? []) {
      const cycle = visit(next);
      if (cycle) return cycle;
    }
    stack.pop();
    state.set(node, 'done');
    return undefined;
  };

  for (const node of edges.keys()) {
    const cycle = visit(node);
    if (cycle) return cycle;
  }
  return undefined;
}

export interface Workspace {
  name: string;
  /** Workspace names listed in the package.json dependencies or devDependencies. */
  declared: ReadonlySet<string>;
  /** Source files keyed by path relative to the workspace's src folder. */
  files: SourceFiles;
}

/** Checks that workspaces import only the workspaces the rules allow, and declare them. */
export function checkWorkspaces(workspaces: readonly Workspace[]): Violation[] {
  const violations: Violation[] = [];
  for (const workspace of workspaces) {
    const allowed = WORKSPACES[workspace.name];
    if (!allowed) {
      violations.push({
        file: workspace.name,
        specifier: '',
        reason: 'workspace missing from WORKSPACES in tests/boundaries/rules.ts',
      });
      continue;
    }
    for (const [file, source] of workspace.files) {
      const location = `${workspace.name}: ${file}`;
      for (const specifier of importsOf(source)) {
        if (specifier.startsWith('.')) {
          const target = posix.normalize(posix.join(posix.dirname(file), specifier));
          if (target.startsWith('..')) {
            violations.push({
              file: location,
              specifier,
              reason: 'relative import leaves the workspace; import the package by name',
            });
          }
          continue;
        }
        const match = /^(@amplify\/[a-z-]+)(\/.*)?$/.exec(specifier);
        if (!match) continue;
        const [, target = '', subpath] = match;
        if (target === workspace.name) {
          violations.push({ file: location, specifier, reason: 'imports itself by package name' });
        } else if (!allowed.includes(target)) {
          violations.push({
            file: location,
            specifier,
            reason: `${workspace.name} may not import ${target}`,
          });
        } else if (!workspace.declared.has(target)) {
          violations.push({
            file: location,
            specifier,
            reason: `${target} is not declared in package.json`,
          });
        } else if (subpath && !SUBPATHS[specifier]?.includes(workspace.name)) {
          violations.push({
            file: location,
            specifier,
            reason: `import ${target} from its entry point, not a subpath`,
          });
        }
      }
    }
  }
  return violations;
}

/** Reads the module table in docs/ARCHITECTURE.md section 3 as module to allowed dependencies. */
export function parseArchitectureModules(markdown: string): {
  modules: Map<string, string[]>;
  openToAll: string[];
} {
  const start = markdown.indexOf('## 3. Modules');
  const end = markdown.indexOf('\n## ', start + 1);
  if (start < 0) throw new Error('docs/ARCHITECTURE.md has no "## 3. Modules" section');
  const section = markdown.slice(start, end < 0 ? undefined : end);

  const modules = new Map<string, string[]>();
  const openToAll: string[] = [];
  for (const line of section.split('\n')) {
    if (!line.startsWith('| `')) continue;
    const cells = line.split('|').map((cell) => cell.trim());
    const name = /^`([a-z]+)`$/.exec(cells[1] ?? '')?.[1];
    const talksTo = cells[3] ?? '';
    if (!name) continue;
    if (/all write to it/i.test(talksTo)) openToAll.push(name);
    const dependencies = [...talksTo.matchAll(/`([a-z]+)`(\s+package)?/g)]
      .filter((found) => !found[2])
      .map((found) => found[1] ?? '');
    modules.set(name, dependencies);
  }
  return { modules, openToAll };
}
