import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPO_ROOT, readSources } from './boundaries/load.ts';

// Every outgoing action needs a permit from the autonomy module (P0-22). A permit is only a type,
// so this test makes sure nothing else makes one: only that module may write "as OutgoingPermit"
// or build the type some other way.
const ISSUER = 'packages/core/src/autonomy/autonomy.ts';
const MAKES_A_PERMIT =
  /\bas\s+(unknown\s+as\s+)?OutgoingPermit\b|<OutgoingPermit>|satisfies\s+OutgoingPermit\b/;

export function permitMakers(files: Iterable<[string, string]>): string[] {
  const found: string[] = [];
  for (const [file, source] of files) {
    if (file === ISSUER || file.endsWith('.test.ts')) continue;
    source.split('\n').forEach((line, index) => {
      if (MAKES_A_PERMIT.test(line)) found.push(`${file}:${String(index + 1)}`);
    });
  }
  return found;
}

describe('outgoing permits', () => {
  it('are made only by the autonomy module', () => {
    // Every workspace's own source, not its node_modules or build output.
    const folders = ['apps', 'packages'].flatMap((group) =>
      readdirSync(join(REPO_ROOT, group)).map((name) => `${group}/${name}/src`),
    );
    const files = folders.flatMap((folder) =>
      [...readSources(join(REPO_ROOT, folder), /\.tsx?$/)].map(
        ([file, source]): [string, string] => [`${folder}/${file}`, source],
      ),
    );
    expect(files.some(([file]) => file === ISSUER)).toBe(true);
    expect(permitMakers(files)).toEqual([]);
  });

  it('notices a permit made anywhere else', () => {
    expect(
      permitMakers([
        ['packages/core/src/scheduling/publish.ts', 'const p = {} as OutgoingPermit;'],
        ['packages/integrations/src/meta.ts', 'const p = x as unknown as OutgoingPermit;'],
        ['packages/core/src/content/x.ts', 'const ok: OutgoingPermit = permit;'],
      ]),
    ).toEqual(['packages/core/src/scheduling/publish.ts:1', 'packages/integrations/src/meta.ts:1']);
  });
});
