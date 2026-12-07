import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPO_ROOT, readSources } from './boundaries/load.ts';

// Model ids live in one config file (CLAUDE.md, P1-05), so a model change is one reviewed edit
// with an eval run. Tests may name models to check that file's behaviour; code may not.
const CONFIG = 'packages/agents/src/models.ts';
const MODEL_ID = /\bclaude-(opus|sonnet|haiku|fable|mythos)-\d/;

export function modelIdsOutsideConfig(files: Iterable<[string, string]>): string[] {
  const found: string[] = [];
  for (const [file, source] of files) {
    if (file === CONFIG || /\.test\.tsx?$/.test(file)) continue;
    source.split('\n').forEach((line, index) => {
      if (MODEL_ID.test(line)) found.push(`${file}:${String(index + 1)}`);
    });
  }
  return found;
}

describe('model ids', () => {
  it('appear only in the model config', () => {
    const folders = ['apps', 'packages'].flatMap((group) =>
      readdirSync(join(REPO_ROOT, group)).map((name) => `${group}/${name}/src`),
    );
    const files = folders.flatMap((folder) =>
      [...readSources(join(REPO_ROOT, folder), /\.(tsx?|json)$/)].map(
        ([file, source]): [string, string] => [`${folder}/${file}`, source],
      ),
    );
    expect(files.some(([file]) => file === CONFIG)).toBe(true);
    expect(modelIdsOutsideConfig(files)).toEqual([]);
  });

  it('notices a model id anywhere else', () => {
    expect(
      modelIdsOutsideConfig([
        ['packages/core/src/cycles/run.ts', "const model = 'claude-sonnet-5-5';"],
        ['packages/agents/src/client.test.ts', "model: 'claude-opus-4-8'"],
        [CONFIG, "DEFAULT_MODEL = 'claude-opus-5-5'"],
      ]),
    ).toEqual(['packages/core/src/cycles/run.ts:1']);
  });
});
