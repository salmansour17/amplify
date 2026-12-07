/** Where the web app runs: the links in emails point here, and only it may call the API from a browser. */
export function appUrl(): string {
  return (process.env.APP_URL ?? 'http://localhost:5173').replace(/\/+$/, '');
}
