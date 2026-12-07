import { requestIdFrom, runWithContext } from '@amplify/shared/server';

interface Request {
  headers: Record<string, string | string[] | undefined>;
}

interface Response {
  setHeader(name: string, value: string): void;
}

/**
 * Gives each request its id (P0-21): the caller's X-Request-Id when it is safe, otherwise a new
 * one. The id goes back in the response header and stays in the context for the whole request.
 */
export function requestContext(request: Request, response: Response, next: () => void): void {
  const requestId = requestIdFrom(request.headers['x-request-id']);
  response.setHeader('x-request-id', requestId);
  runWithContext({ requestId }, next);
}
