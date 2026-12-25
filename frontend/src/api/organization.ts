import { queryOptions } from '@tanstack/react-query';
import { request, requestPage } from './http';
import type { Branch, Organization, Service, Staff, Tokens, User } from './types';

const CATALOG = { staleTime: 5 * 60_000 };

export const organizationQuery = queryOptions({
  queryKey: ['organization'],
  queryFn: () => request<Organization>('GET', 'organizations/me'),
  ...CATALOG,
});

export const userQuery = queryOptions({
  queryKey: ['user'],
  queryFn: () => request<User>('GET', 'auth/me'),
  ...CATALOG,
});

function catalogQuery<T>(path: string) {
  return queryOptions({
    queryKey: ['catalog', path],
    queryFn: async () =>
      (await requestPage<T>(path, { pageSize: 100, sortOrder: 'asc', sortBy: 'createdAt' })).data,
    ...CATALOG,
  });
}

export const branchesQuery = catalogQuery<Branch>('branches');
export const servicesQuery = catalogQuery<Service>('services');
export const staffQuery = catalogQuery<Staff>('staff');

export function login(credentials: { email: string; password: string }) {
  return request<{ user: User; tokens: Tokens }>('POST', 'auth/login', { body: credentials });
}

export function logout(refreshToken: string) {
  return request<void>('POST', 'auth/logout', { body: { refreshToken } });
}
