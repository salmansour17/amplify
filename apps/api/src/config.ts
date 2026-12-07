/** Where the web app runs: the links in emails point here, and only it may call the API from a browser. */
export function appUrl(): string {
  return (process.env.APP_URL ?? 'http://localhost:5173').replace(/\/+$/, '');
}

/**
 * Pull request previews of the web app (P0-20) live on subdomains of one host, such as
 * `pr-42.amplify-staging.pages.dev`. When APP_PREVIEW_HOST names that host, those previews may
 * call the API too. Staging only: production leaves it unset.
 */
export function previewOrigin(): RegExp | null {
  const host = process.env.APP_PREVIEW_HOST?.trim().toLowerCase();
  if (!host) return null;
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host)) {
    throw new Error('APP_PREVIEW_HOST must be a host name such as amplify-staging.pages.dev');
  }
  return new RegExp(`^https://[a-z0-9-]+\\.${host.replaceAll('.', '\\.')}$`);
}

/** The browser origins allowed to call the API. */
export function corsOrigins(): (string | RegExp)[] {
  const preview = previewOrigin();
  return preview ? [appUrl(), preview] : [appUrl()];
}

/** The commit this build came from, set by the deploy (P0-20), so a check can see what is live. */
export function version(): string {
  return process.env.GIT_SHA?.trim() || 'dev';
}
