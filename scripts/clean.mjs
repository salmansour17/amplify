// Removes build output from every workspace.
import { readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

for (const group of ['apps', 'packages']) {
  for (const name of readdirSync(group)) {
    for (const target of ['dist', 'tsconfig.build.tsbuildinfo', 'coverage']) {
      rmSync(join(group, name, target), { recursive: true, force: true });
    }
  }
}
