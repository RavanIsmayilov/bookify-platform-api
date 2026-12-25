import { queryOptions } from '@tanstack/react-query';
import type { SlotFetcher } from './bookings';
import { request } from './http';
import type {
  BookingReceipt,
  Branch,
  HoldReceipt,
  Organization,
  PublicStaff,
  Service,
  SlotDay,
} from './types';

export interface ContactDetails {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  customerNotes?: string;
}

const base = (slug: string) => `public/organizations/${slug}`;

export const publicOrganizationQuery = (slug: string) =>
  queryOptions({
    queryKey: ['public', slug],
    queryFn: () => request<Organization>('GET', base(slug)),
    retry: false,
  });

export const publicBranchesQuery = (slug: string) =>
  queryOptions({
    queryKey: ['public', slug, 'branches'],
    queryFn: () => request<Branch[]>('GET', `${base(slug)}/branches`),
  });

export const publicServicesQuery = (slug: string, branchId: string) =>
  queryOptions({
    queryKey: ['public', slug, 'services', branchId],
    queryFn: () => request<Service[]>('GET', `${base(slug)}/services`, { query: { branchId } }),
    enabled: branchId !== '',
  });

export const publicStaffQuery = (slug: string, branchId: string, serviceId: string) =>
  queryOptions({
    queryKey: ['public', slug, 'staff', branchId, serviceId],
    queryFn: () =>
      request<PublicStaff[]>('GET', `${base(slug)}/staff`, { query: { branchId, serviceId } }),
    enabled: serviceId !== '',
  });

export const publicSlots =
  (slug: string): SlotFetcher =>
  (query) =>
    request<SlotDay[]>('GET', `${base(slug)}/availability`, { query: { ...query } });

export function holdSlot(
  slug: string,
  body: { branchId: string; serviceId: string; staffId: string; startAt: string },
) {
  return request<HoldReceipt>('POST', `${base(slug)}/holds`, { body });
}

export function releaseHold(slug: string, token: string) {
  return request<void>('DELETE', `${base(slug)}/holds/${token}`);
}

export function confirmHold(slug: string, holdToken: string, contact: ContactDetails) {
  return request<BookingReceipt>('POST', `${base(slug)}/bookings/confirm`, {
    body: { holdToken, ...contact },
    idempotencyKey: holdToken,
  });
}
