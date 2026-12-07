import { vi } from 'vitest';

export interface FakeAnswer {
  status: number;
  body?: unknown;
  headers?: Record<string, string>;
}

/**
 * A stand-in for the API in tests: answers `METHOD /api/path` from `answers` and records each
 * call with its body. Anything unlisted answers 500, so a test sees an unexpected call fail.
 */
export function fakeApi(answers: Record<string, FakeAnswer | ((body: unknown) => FakeAnswer)>) {
  const calls: { method: string; path: string; body: unknown; authorization: string | null }[] = [];
  vi.stubGlobal('fetch', (input: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    const body: unknown = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    calls.push({
      method,
      path: input,
      body,
      authorization: new Headers(init.headers).get('authorization'),
    });
    const found = answers[`${method} ${input}`];
    const answer = typeof found === 'function' ? found(body) : (found ?? { status: 500 });
    return Promise.resolve(
      new Response(answer.body === undefined ? null : JSON.stringify(answer.body), {
        status: answer.status,
        headers: answer.headers ?? {},
      }),
    );
  });
  return calls;
}

export const AGENCY = { id: '019aee00-0000-7000-8000-000000000001', name: 'Demo agency' };

export const BRANDS = [
  {
    id: '019aee00-0000-7000-8000-000000000101',
    name: 'Balesh',
    locale: 'ar',
    website: null,
    archived: false,
  },
  {
    id: '019aee00-0000-7000-8000-000000000102',
    name: 'Example café',
    locale: 'ar',
    website: null,
    archived: false,
  },
];

/** The demo agency's owner with two brands: what most shell tests need. */
export function agencyOwnerApi(
  extra: Record<string, FakeAnswer | ((body: unknown) => FakeAnswer)> = {},
  role = 'owner',
) {
  return fakeApi({
    'GET /api/me': {
      status: 200,
      body: {
        id: '019aee00-0000-7000-8000-000000001001',
        email: 'owner@agency.example',
        name: 'Owner',
        locale: 'en',
        organizations: [{ ...AGENCY, role }],
      },
    },
    [`GET /api/orgs/${AGENCY.id}/brands?archived=true`]: { status: 200, body: BRANDS },
    ...extra,
  });
}
