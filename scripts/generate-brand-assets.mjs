// Generates the web app's icons and social preview from the logo sources in docs/brand/logo.
// Run it after a logo change: npm run brand-assets. The output is committed in apps/web/public.
//
// It renders with a locally installed Chrome or Edge in headless mode, so the brand fonts load
// from the Fontsource packages exactly as in the app and no image library is needed.
// Set BROWSER_PATH to point at a browser if the usual install paths do not find one.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const logo = (name) => readFileSync(join(root, 'docs/brand/logo', name), 'utf8');
const out = join(root, 'apps/web/public');
const font = (path) => pathToFileURL(join(root, 'node_modules', path)).href;

const BROWSERS = [
  process.env.BROWSER_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/microsoft-edge',
];
const browser = BROWSERS.find((path) => path && existsSync(path));
if (!browser) {
  console.error('No Chrome or Edge found. Set BROWSER_PATH to a Chromium based browser.');
  process.exit(1);
}

const work = mkdtempSync(join(tmpdir(), 'amplify-brand-'));

/** Renders an HTML body at an exact pixel size and returns the PNG bytes. */
function render(name, width, height, body, { transparent = false, css = '' } = {}) {
  const html = join(work, `${name}.html`);
  const png = join(work, `${name}.png`);
  writeFileSync(
    html,
    `<!doctype html><html><head><meta charset="utf-8"><style>
      html, body { margin: 0; inline-size: ${width}px; block-size: ${height}px; overflow: hidden; }
      body > svg { display: block; inline-size: 100%; block-size: 100%; }
      ${css}
    </style></head><body>${body}</body></html>`,
  );
  execFileSync(
    browser,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--allow-file-access-from-files',
      '--force-device-scale-factor=1',
      ...(transparent ? ['--default-background-color=00000000'] : []),
      `--window-size=${width},${height}`,
      `--screenshot=${png}`,
      pathToFileURL(html).href,
    ],
    { stdio: 'ignore' },
  );
  const bytes = readFileSync(png);
  if (bytes.readUInt32BE(16) !== width || bytes.readUInt32BE(20) !== height) {
    throw new Error(`${name}: the browser rendered the wrong size`);
  }
  return bytes;
}

/** An ICO file that holds PNG images, which every current browser reads. */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2); // Type 1 is an icon.
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, index) => {
    const entry = 6 + 16 * index;
    header.writeUInt8(size, entry);
    header.writeUInt8(size, entry + 1);
    header.writeUInt16LE(1, entry + 4); // Colour planes.
    header.writeUInt16LE(32, entry + 6); // Bits per pixel.
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map(({ png }) => png)]);
}

const appIcon = logo('app-icon.svg');
const mark = logo('mark.svg');

// A full bleed square with the mark at the app icon's proportions. iOS and Android cut their own
// shape out of it, so the mark keeps clear of the edges (inside the maskable safe zone).
const fullBleed = `<div style="display:grid;place-items:center;block-size:100%;background:#ffffff">
  <div style="inline-size:79%;block-size:79%">${mark.replace('<svg ', '<svg width="100%" height="100%" ')}</div>
</div>`;

const files = {
  'favicon.svg': appIcon,
  'favicon.ico': ico(
    [16, 32, 48].map((size) => ({
      size,
      png: render(`favicon-${size}`, size, size, appIcon, { transparent: true }),
    })),
  ),
  'icon-192.png': render('icon-192', 192, 192, appIcon, { transparent: true }),
  'icon-512.png': render('icon-512', 512, 512, appIcon, { transparent: true }),
  'icon-maskable-512.png': render('icon-maskable-512', 512, 512, fullBleed),
  'apple-touch-icon.png': render('apple-touch-icon', 180, 180, fullBleed),
  'social-preview.png': render(
    'social-preview',
    1200,
    630,
    `<main>
      <div class="mark">${mark.replace('<svg ', '<svg width="100%" height="100%" ')}</div>
      <p class="wordmark">amplify</p>
      <p class="tagline" lang="en">Your marketing co-founder</p>
      <p class="tagline" lang="ar" dir="rtl">شريكك المؤسّس في التسويق</p>
    </main>`,
    {
      css: `
        @font-face { font-family: 'Alexandria'; font-weight: 100 900;
          src: url('${font('@fontsource-variable/alexandria/files/alexandria-latin-wght-normal.woff2')}') format('woff2'); }
        @font-face { font-family: 'Inter'; font-weight: 100 900;
          src: url('${font('@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')}') format('woff2'); }
        @font-face { font-family: 'IBM Plex Sans Arabic'; font-weight: 500;
          src: url('${font('@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-500-normal.woff2')}') format('woff2'); }
        body { background: #f8f4f5; color: #22121a; }
        main { box-sizing: border-box; block-size: 100%; padding-inline: 96px; display: flex;
          flex-direction: column; justify-content: center; border-block-end: 12px solid #b3183a; }
        p { margin: 0; }
        .mark { inline-size: 168px; block-size: 168px; margin-inline-start: -14px; }
        .wordmark { font: 600 132px/1.1 'Alexandria'; letter-spacing: -0.02em; margin-block: 8px 28px; }
        .tagline { font: 500 44px/1.5 'Inter'; color: #6e5a62; }
        .tagline[lang='ar'] { font-family: 'IBM Plex Sans Arabic'; align-self: flex-start; }
      `,
    },
  ),
};

for (const [name, content] of Object.entries(files)) {
  writeFileSync(join(out, name), content);
  console.log(`apps/web/public/${name}`);
}
rmSync(work, { recursive: true, force: true });
