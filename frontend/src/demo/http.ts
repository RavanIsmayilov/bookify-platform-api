import type { DemoState } from './state';

export interface DemoRequest {
  state: DemoState;
  params: Record<string, string>;
  query: URLSearchParams;
  body: Record<string, unknown>;
}

export interface DemoRoute {
  method: string;
  pattern: RegExp;
  handle: (request: DemoRequest) => unknown;
}

export class DemoError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function route(
  method: string,
  path: string,
  handle: (request: DemoRequest) => unknown,
): DemoRoute {
  const pattern = new RegExp(`^${path.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`);
  return { method, pattern, handle };
}

export function required<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new DemoError(404, `${what} was not found`);
  return value;
}

export function paginate<T>(items: T[], query: URLSearchParams) {
  const page = Number(query.get('page') ?? 1);
  const pageSize = Number(query.get('pageSize') ?? 20);
  return {
    data: items.slice((page - 1) * pageSize, page * pageSize),
    meta: {
      page,
      pageSize,
      totalItems: items.length,
      totalPages: Math.max(1, Math.ceil(items.length / pageSize)),
    },
  };
}
