import type { Session } from '@supabase/supabase-js';

/**
 * A failed API call: the HTTP status, the API's error code when it sent one, and the request id
 * (P0-21) that finds the call in the API's logs and in Sentry.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | undefined,
    readonly requestId?: string,
  ) {
    super(code ?? `HTTP ${String(status)}`);
    this.name = 'ApiError';
  }
}

/** The API's address: VITE_API_URL in staging, or this site's /api, which Vite passes on locally. */
const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

/** Calls the API as the signed-in person. Answers the parsed JSON, or nothing for an empty answer. */
export async function apiRequest<T>(
  session: Session,
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const response = await fetch(`${API_BASE}/api${path}`, {
    method: options.method ?? 'GET',
    headers: {
      authorization: `Bearer ${session.access_token}`,
      ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
  });
  const text = await response.text();
  const data: unknown = text ? JSON.parse(text) : undefined;
  if (!response.ok) {
    const code =
      data && typeof data === 'object' && 'code' in data && typeof data.code === 'string'
        ? data.code
        : undefined;
    throw new ApiError(response.status, code, response.headers.get('x-request-id') ?? undefined);
  }
  return data as T;
}
