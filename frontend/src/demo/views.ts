import type { Booking } from '@/api/types';
import { required } from './http';
import type { DemoBooking, DemoState } from './state';

const byId = <T extends { id: string }>(items: T[], id: string, what: string) =>
  required(
    items.find((item) => item.id === id),
    what,
  );

export function toBooking(state: DemoState, booking: DemoBooking): Booking {
  const branch = byId(state.branches, booking.branchId, 'Branch');
  const { firstName, lastName, email, phone } = byId(
    state.customers,
    booking.customerId,
    'Customer',
  );
  return {
    ...booking,
    branch: { name: branch.name, timezone: branch.timezone },
    service: { name: byId(state.services, booking.serviceId, 'Service').name },
    staff: { displayName: byId(state.staff, booking.staffId, 'Specialist').displayName },
    customer: { firstName, lastName, email, phone },
  };
}

export const findBooking = (state: DemoState, id: string | undefined) =>
  byId(state.bookings, id ?? '', 'Booking');

export const findService = (state: DemoState, id: string) => byId(state.services, id, 'Service');
