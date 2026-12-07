// Checks that a deploy is live (P0-20): the API answers its health check with the commit that
// was deployed, and the web app's page loads. A machine that was asleep or still starting gets a
// few minutes. Used by .github/workflows/deploy-staging.yml.
//
//   API_URL=https://api.example WEB_URL=https://web.example SHA=<commit> node scripts/check-live.mjs

const { API_URL, WEB_URL, SHA } = process.env;
const ATTEMPTS = Number(process.env.ATTEMPTS ?? 36);
const WAIT_MS = Number(process.env.WAIT_MS ?? 5000);

if (!API_URL || !WEB_URL || !SHA) {
  console.error('Set API_URL, WEB_URL and SHA.');
  process.exit(1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function until(what, test) {
  let last = 'no answer yet';
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    try {
      const result = await test();
      if (result === true) {
        console.log(`${what}: yes`);
        return;
      }
      last = result;
    } catch (error) {
      last = error instanceof Error ? error.message : String(error);
    }
    if (attempt < ATTEMPTS) await sleep(WAIT_MS);
  }
  console.error(`${what}: no (${last})`);
  process.exit(1);
}

const api = API_URL.replace(/\/+$/, '');
await until(`The API runs ${SHA}`, async () => {
  const response = await fetch(`${api}/api/health`, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) return `status ${response.status}`;
  const body = await response.json();
  return body.version === SHA ? true : `it runs ${body.version}`;
});

await until('The web app loads', async () => {
  const response = await fetch(WEB_URL, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) return `status ${response.status}`;
  const html = await response.text();
  return html.includes('id="root"') ? true : 'the page has no app root';
});
