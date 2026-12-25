import { session } from './session';
import type { Page, Tokens } from './types';

export type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';
type Query = Record<string, string | number | undefined>;
type Transport = (url: string, init: RequestInit) => Promise<Response>;

interface Options {
  query?: Query;
  body?: unknown;
  idempotencyKey?: string;
}

const BASE = '/api/v1';
let transport: Transport = (url, init) => fetch(url, init);
let refreshing: Promise<boolean> | null = null;

export function setTransport(next: Transport) {
  transport = next;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

function buildUrl(path: string, query: Query = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  const search = params.toString();
  return `${BASE}/${path}${search ? `?${search}` : ''}`;
}

function send(method: Method, path: string, { query, body, idempotencyKey }: Options) {
  const headers = new Headers();
  const tokens = session.get();
  if (tokens) headers.set('Authorization', `Bearer ${tokens.accessToken}`);
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  if (idempotencyKey) headers.set('Idempotency-Key', idempotencyKey);
  return transport(buildUrl(path, query), { method, headers, body: JSON.stringify(body) });
}

async function refreshTokens() {
  const tokens = session.get();
  if (!tokens) return false;
  const response = await send('POST', 'auth/refresh', {
    body: { refreshToken: tokens.refreshToken },
  });
  if (!response.ok) {
    session.set(null);
    return false;
  }
  const { data } = (await response.json()) as { data: Tokens };
  session.set(data);
  return true;
}

function refreshOnce() {
  refreshing ??= refreshTokens().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function toError(response: Response) {
  const payload = await response.json().catch(() => null);
  const error = payload?.error;
  return new ApiError(
    response.status,
    error?.code ?? 'UNKNOWN',
    error?.message ?? 'The server did not answer. Try again in a moment.',
  );
}

async function call(method: Method, path: string, options: Options = {}) {
  let response = await send(method, path, options);
  const canRefresh = response.status === 401 && !path.startsWith('auth/') && session.get();
  if (canRefresh && (await refreshOnce())) response = await send(method, path, options);
  if (!response.ok) throw await toError(response);
  return response;
}

export async function request<T>(method: Method, path: string, options?: Options): Promise<T> {
  const response = await call(method, path, options);
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text).data : undefined) as T;
}

export async function requestPage<T>(path: string, query?: Query): Promise<Page<T>> {
  return (await call('GET', path, { query })).json();
}

export async function requestBlob(path: string, query?: Query): Promise<Blob> {
  return (await call('GET', path, { query })).blob();
}
