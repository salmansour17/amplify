import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPO_ROOT, readSources } from './boundaries/load.ts';
import { findPhysicalStyling } from './logical-css/check.ts';

const STYLED_FOLDERS = ['apps/web/src', 'packages/ui/src', 'packages/ui/styles'];

describe('logical CSS', () => {
  it('no physical left or right styling in the web app or the design system', () => {
    const findings = STYLED_FOLDERS.flatMap((folder) =>
      [...readSources(join(REPO_ROOT, folder), /\.(css|tsx?)$/)].flatMap(([file, source]) =>
        findPhysicalStyling(file, source).map(
          (found) => `${folder}/${file}:${String(found.line)} ${found.text} (use ${found.use})`,
        ),
      ),
    );
    expect(findings).toEqual([]);
  });
});

describe('findPhysicalStyling', () => {
  const lines = (file: string, source: string) =>
    findPhysicalStyling(file, source).map((found) => found.line);

  it('flags physical CSS properties and values', () => {
    expect(lines('a.css', 'a { margin-left: 4px; }')).toEqual([1]);
    expect(lines('a.css', ['a {', '  right: 0;', '}'].join('\n'))).toEqual([2]);
    expect(lines('a.css', 'a { text-align: left; }')).toEqual([1]);
    expect(lines('a.css', 'a { border-top-right-radius: 4px; }')).toEqual([1]);
    expect(lines('a.css', 'a { @apply ml-4; }')).toEqual([1]);
  });

  it('accepts logical CSS', () => {
    const css = [
      'a { margin-inline-start: 4px; padding-inline: 8px; inset-inline-end: 0; }',
      'b { text-align: start; border-start-end-radius: 4px; }',
      'c { @apply ms-4 ps-2 text-start; }',
      '/* the left column */',
    ].join('\n');
    expect(lines('a.css', css)).toEqual([]);
  });

  it('flags physical Tailwind classes in code', () => {
    expect(lines('A.tsx', '<div className="ml-4 p-2" />')).toEqual([1]);
    expect(lines('A.tsx', '<div className="flex pr-2" />')).toEqual([1]);
    expect(lines('A.tsx', "<div className={'absolute left-0'} />")).toEqual([1]);
    expect(lines('A.tsx', '<div className="text-right" />')).toEqual([1]);
    expect(lines('A.tsx', '<div className="rounded-tl-lg" />')).toEqual([1]);
    expect(lines('A.tsx', '<div className="-mr-2" />')).toEqual([1]);
  });

  it('accepts logical Tailwind classes and ordinary words', () => {
    expect(
      lines('A.tsx', '<div className="ms-4 pe-2 px-6 mx-auto start-0 text-start rounded-s-lg" />'),
    ).toEqual([]);
    expect(lines('A.tsx', "const label = t('nav.left');")).toEqual([]);
    expect(lines('A.tsx', '// move the panel to the right')).toEqual([]);
  });

  it('flags physical style objects', () => {
    expect(lines('A.tsx', '<div style={{ marginLeft: 4 }} />')).toEqual([1]);
    expect(lines('A.tsx', "<div style={{ textAlign: 'right' }} />")).toEqual([1]);
    expect(lines('A.tsx', '<div style={{ left: 0 }} />')).toEqual([1]);
  });

  it('skips a line marked logical-css-ignore', () => {
    expect(
      lines('A.tsx', '<div className="ml-4" /> // logical-css-ignore: the chart axis'),
    ).toEqual([]);
  });
});
