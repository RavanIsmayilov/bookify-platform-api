import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { request, requestPage } from './http';
import type { ActiveHold, Booking, BookingDetail, BookingStatus, SlotDay } from './types';

const LIVE = { refetchInterval: 30_000 };

export interface BookingFilters {
  page: number;
  pageSize: number;
  status?: BookingStatus;
  staffId?: string;
  from?: string;
  to?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface SlotQuery {
  branchId: string;
  serviceId: string;
  staffId?: string;
  dateFrom: string;
  dateTo: string;
}

export interface NewBooking {
  branchId: string;
  serviceId: string;
  staffId: string;
  customerId: string;
  startAt: string;
  customerNotes?: string;
}

export type BookingAction = 'confirm' | 'check-in' | 'start' | 'complete' | 'no-show';

export const bookingsQuery = (filters: BookingFilters) =>
  queryOptions({
    queryKey: ['bookings', 'list', filters],
    queryFn: () => requestPage<Booking>('bookings', { ...filters }),
    placeholderData: keepPreviousData,
    ...LIVE,
  });

export const bookingQuery = (id: string) =>
  queryOptions({
    queryKey: ['bookings', 'detail', id],
    queryFn: () => request<BookingDetail>('GET', `bookings/${id}`),
  });

export const holdsQuery = queryOptions({
  queryKey: ['bookings', 'holds'],
  queryFn: async () =>
    (await requestPage<ActiveHold>('reports/expiring-holds', { pageSize: 100 })).data,
  ...LIVE,
});

export type SlotFetcher = (query: SlotQuery) => Promise<SlotDay[]>;

export const fetchSlots: SlotFetcher = (query) =>
  request<SlotDay[]>('GET', 'availability', { query: { ...query } });

export const slotsQuery = (fetcher: SlotFetcher, query: SlotQuery) =>
  queryOptions({
    queryKey: ['bookings', 'slots', query],
    queryFn: () => fetcher(query),
  });

export function createBooking(body: NewBooking, idempotencyKey: string) {
  return request<Booking>('POST', 'bookings', { body, idempotencyKey });
}

export function runBookingAction(id: string, action: BookingAction) {
  return request<Booking>('PATCH', `bookings/${id}/${action}`);
}

export function cancelBooking(id: string, reason: string) {
  return request<Booking>('PATCH', `bookings/${id}/cancel`, { body: { reason } });
}

export function moveBooking(booking: Booking, newStartAt: string, newStaffId: string) {
  return request<Booking>('PATCH', `bookings/${booking.id}/reschedule`, {
    body: { newStartAt, newStaffId, version: booking.version },
  });
}
