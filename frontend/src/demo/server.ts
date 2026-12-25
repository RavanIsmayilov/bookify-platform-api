import { DemoError, type DemoRoute } from './http';
import { bookingRoutes } from './routes/bookings';
import { publicRoutes } from './routes/public';
import { reportRoutes } from './routes/reports';
import { workspaceRoutes } from './routes/workspace';
import type { DemoState } from './state';

const ROUTES: DemoRoute[] = [
  ...bookingRoutes,
  ...workspaceRoutes,
  ...reportRoutes,
  ...publicRoutes,
];

const isPage = (result: unknown): result is { data: unknown[]; meta: unknown } =>
  typeof result === 'object' && result !== null && 'data' in result && 'meta' in result;

function toResponse(result: unknown) {
  if (result === undefined) return new Response(null, { status: 204 });
  if (result instanceof Blob) return new Response(result);
  return Response.json(isPage(result) ? result : { data: result });
}

function toErrorResponse(error: unknown) {
  const status = error instanceof DemoError ? error.status : 500;
  const message = error instanceof Error ? error.message : 'Unknown error';
  return Response.json({ error: { code: 'DEMO', message } }, { status });
}

export function handleRequest(state: DemoState, url: string, init: RequestInit): Response {
  const { pathname, searchParams } = new URL(url, 'http://demo.local');
  const path = pathname.replace('/api/v1/', '');
  for (const { method, pattern, handle } of ROUTES) {
    const match = method === init.method ? pattern.exec(path) : null;
    if (!match) continue;
    try {
      const body = typeof init.body === 'string' ? JSON.parse(init.body) : {};
      return toResponse(handle({ state, params: { ...match.groups }, query: searchParams, body }));
    } catch (error) {
      return toErrorResponse(error);
    }
  }
  return toErrorResponse(new DemoError(404, `No demo answer for ${path}`));
}
