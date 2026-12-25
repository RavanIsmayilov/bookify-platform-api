import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { request, requestPage } from './http';
import type { Customer, CustomerBooking } from './types';

export interface NewCustomer {
  firstName: string;
  lastName: string;
  phone?: string;
  email?: string;
}

export const customersQuery = (search: string, page = 1, pageSize = 12) =>
  queryOptions({
    queryKey: ['customers', 'list', search, page, pageSize],
    queryFn: () =>
      requestPage<Customer>('customers', {
        search,
        page,
        pageSize,
        sortBy: 'firstName',
        sortOrder: 'asc',
      }),
    placeholderData: keepPreviousData,
  });

export const customerQuery = (id: string) =>
  queryOptions({
    queryKey: ['customers', 'detail', id],
    queryFn: () => request<Customer>('GET', `customers/${id}`),
  });

export const customerBookingsQuery = (id: string) =>
  queryOptions({
    queryKey: ['bookings', 'customer', id],
    queryFn: () => request<CustomerBooking[]>('GET', `customers/${id}/bookings`),
  });

export function createCustomer(body: NewCustomer) {
  return request<Customer>('POST', 'customers', { body });
}
