import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { SourceFiles, Workspace } from './check.ts';

export const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));

const SOURCE = /\.(?:[cm]?[jt]sx?)$/;

/** All source files under a folder, keyed by forward-slash path relative to it. */
export function readSources(dir: string, pattern: RegExp = SOURCE): SourceFiles {
  const files = new Map<string, string>();
  const walk = (current: string): void => {
    for (const entry of readdirSync(current)) {
      const path = join(current, entry);
      if (statSync(path).isDirectory()) walk(path);
      else if (pattern.test(entry) && !entry.endsWith('.d.ts')) {
        files.set(relative(dir, path).split(sep).join('/'), readFileSync(path, 'utf8'));
      }
    }
  };
  try {
    walk(dir);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  return files;
}

interface PackageJson {
  name: string;
  workspaces?: string[];
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

function readPackage(dir: string): PackageJson {
  return JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as PackageJson;
}

/** Every npm workspace in the repository with its declared dependencies and its src files. */
export function readWorkspaces(): Workspace[] {
  const root = readPackage(REPO_ROOT);
  return (root.workspaces ?? []).map((path) => {
    const dir = join(REPO_ROOT, path);
    const pkg = readPackage(dir);
    return {
      name: pkg.name,
      declared: new Set([
        ...Object.keys(pkg.dependencies ?? {}),
        ...Object.keys(pkg.devDependencies ?? {}),
      ]),
      files: readSources(join(dir, 'src')),
    };
  });
}
