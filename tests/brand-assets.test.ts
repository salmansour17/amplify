import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPO_ROOT } from './boundaries/load.ts';

// The icons and social preview in apps/web/public come from docs/brand/logo through
// scripts/generate-brand-assets.mjs. These tests keep the files, the manifest and index.html in step.

const PUBLIC = join(REPO_ROOT, 'apps/web/public');
const read = (file: string) => readFileSync(join(PUBLIC, file));
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function pngSize(bytes: Buffer): string {
  expect(bytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true);
  return `${String(bytes.readUInt32BE(16))}x${String(bytes.readUInt32BE(20))}`;
}

interface ManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose: string;
}

const manifest = JSON.parse(read('manifest.webmanifest').toString('utf8')) as {
  name: string;
  start_url: string;
  display: string;
  icons: ManifestIcon[];
};
const indexHtml = readFileSync(join(REPO_ROOT, 'apps/web/index.html'), 'utf8');

describe('brand assets', () => {
  it.each([
    ['icon-192.png', '192x192'],
    ['icon-512.png', '512x512'],
    ['icon-maskable-512.png', '512x512'],
    ['apple-touch-icon.png', '180x180'],
    ['social-preview.png', '1200x630'],
  ])('%s is a PNG of %s', (file, size) => {
    expect(pngSize(read(file))).toBe(size);
  });

  it('favicon.ico holds 16, 32 and 48 pixel images', () => {
    const ico = read('favicon.ico');
    expect(ico.readUInt16LE(0)).toBe(0);
    expect(ico.readUInt16LE(2)).toBe(1);
    const count = ico.readUInt16LE(4);
    const sizes = Array.from({ length: count }, (_, index) => {
      const entry = 6 + 16 * index;
      const length = ico.readUInt32LE(entry + 8);
      const offset = ico.readUInt32LE(entry + 12);
      const size = ico.readUInt8(entry) || 256;
      expect(pngSize(ico.subarray(offset, offset + length))).toBe(
        `${String(size)}x${String(size)}`,
      );
      return size;
    });
    expect(sizes).toEqual([16, 32, 48]);
  });

  it('favicon.svg is the app icon from the brand folder', () => {
    expect(read('favicon.svg').toString('utf8')).toBe(
      readFileSync(join(REPO_ROOT, 'docs/brand/logo/app-icon.svg'), 'utf8'),
    );
  });

  it('the manifest lists icons that exist at the size it claims', () => {
    expect(manifest).toMatchObject({ name: 'Amplify', start_url: '/', display: 'standalone' });
    expect(manifest.icons.map((icon) => icon.purpose).sort()).toEqual(['any', 'any', 'maskable']);
    for (const icon of manifest.icons) {
      expect(pngSize(read(icon.src.replace(/^\//, '')))).toBe(icon.sizes);
    }
  });

  it('index.html links every icon, the manifest and the social preview', () => {
    const linked = [...indexHtml.matchAll(/(?:href|content)="\/([^"]+)"/g)].map(
      (match) => match[1],
    );
    expect(linked.sort()).toEqual([
      'apple-touch-icon.png',
      'favicon.ico',
      'favicon.svg',
      'manifest.webmanifest',
      'social-preview.png',
    ]);
    for (const file of linked) expect(existsSync(join(PUBLIC, file ?? ''))).toBe(true);
    expect(indexHtml).toContain('<meta name="twitter:card" content="summary_large_image" />');
  });
});
