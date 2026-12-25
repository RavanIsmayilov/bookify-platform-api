import { DateTime } from 'luxon';
import type { BookingStatus } from '@/api/types';
import { overlaps } from '@/lib/intervals';
import { toUtc } from '@/lib/time';
import { blockedTimes, findSlots } from '../availability';
import { ZONE } from '../catalog';
import { DemoError, type DemoRequest, paginate, route } from '../http';
import type { DemoBooking, DemoState } from '../state';
import { findBooking, findService, toBooking } from '../views';

const ACTIONS: Record<string, BookingStatus> = {
  confirm: 'CONFIRMED',
  'check-in': 'CHECKED_IN',
  start: 'IN_PROGRESS',
  complete: 'COMPLETED',
  'no-show': 'NO_SHOW',
};

const nowUtc = () => toUtc(DateTime.now());

function changeStatus(booking: DemoBooking, status: BookingStatus, reason: string | null = null) {
  booking.history.push({
    id: crypto.randomUUID(),
    fromStatus: booking.status,
    toStatus: status,
    reason,
    createdAt: nowUtc(),
  });
  booking.status = status;
  booking.version += 1;
}

function timing(
  state: DemoState,
  staffId: string,
  serviceId: string,
  startAt: string,
  own?: string,
) {
  const start = Date.parse(startAt);
  const end = start + findService(state, serviceId).durationMinutes * 60_000;
  if (blockedTimes(state, staffId, own).some((other) => overlaps({ start, end }, other))) {
    throw new DemoError(409, 'Someone just took this time. Pick another one.');
  }
  const serviceEndAt = toUtc(DateTime.fromMillis(end));
  return { startAt, serviceEndAt, blockedFrom: startAt, blockedUntil: serviceEndAt };
}

interface NewDemoBooking {
  branchId: string;
  serviceId: string;
  staffId: string;
  customerId: string;
  startAt: string;
}

export function addBooking(
  state: DemoState,
  input: NewDemoBooking,
  status: BookingStatus,
  holdId?: string,
) {
  const { price, currency } = findService(state, input.serviceId);
  const createdAt = nowUtc();
  const booking: DemoBooking = {
    ...input,
    ...timing(state, input.staffId, input.serviceId, input.startAt, holdId),
    id: crypto.randomUUID(),
    bookingNumber: `BK-${(state.bookings.length + 48_211).toString(36).toUpperCase()}`,
    status,
    source: status === 'PENDING' ? 'CUSTOMER' : 'ADMIN',
    customerNotes: null,
    price,
    currency,
    cancellationReason: null,
    version: 1,
    createdAt,
    history: [
      { id: crypto.randomUUID(), fromStatus: null, toStatus: status, reason: null, createdAt },
    ],
  };
  state.bookings.push(booking);
  return booking;
}

function list({ state, query }: DemoRequest) {
  const from = query.get('from') ?? '';
  const to = query.get('to') ?? '9999';
  const direction = query.get('sortOrder') === 'asc' ? 1 : -1;
  const matches = state.bookings
    .filter(
      (booking) =>
        booking.startAt >= from &&
        booking.startAt <= to &&
        booking.status === (query.get('status') ?? booking.status) &&
        booking.staffId === (query.get('staffId') ?? booking.staffId),
    )
    .sort((a, b) => direction * a.startAt.localeCompare(b.startAt));
  const { data, meta } = paginate(matches, query);
  return { data: data.map((booking) => toBooking(state, booking)), meta };
}

export function availability({ state, query }: DemoRequest) {
  const from = DateTime.fromISO(query.get('dateFrom') ?? '', { zone: ZONE });
  const until = DateTime.fromISO(query.get('dateTo') ?? '', { zone: ZONE });
  return findSlots(state, {
    branchId: query.get('branchId') ?? '',
    serviceId: query.get('serviceId') ?? '',
    staffId: query.get('staffId') ?? undefined,
    from,
    days: Math.round(until.diff(from, 'days').days) + 1,
    now: DateTime.now(),
  });
}

export const bookingRoutes = [
  route('GET', 'bookings', list),
  route('GET', 'bookings/:id', ({ state, params }) =>
    toBooking(state, findBooking(state, params.id)),
  ),
  route('POST', 'bookings', ({ state, body }) =>
    toBooking(state, addBooking(state, body as unknown as NewDemoBooking, 'CONFIRMED')),
  ),
  route('PATCH', 'bookings/:id/cancel', ({ state, params, body }) => {
    const booking = findBooking(state, params.id);
    booking.cancellationReason = String(body.reason);
    changeStatus(booking, 'CANCELLED', booking.cancellationReason);
    return toBooking(state, booking);
  }),
  route('PATCH', 'bookings/:id/reschedule', ({ state, params, body }) => {
    const booking = findBooking(state, params.id);
    const staffId = String(body.newStaffId);
    Object.assign(
      booking,
      timing(state, staffId, booking.serviceId, String(body.newStartAt), booking.id),
      { staffId },
    );
    changeStatus(booking, booking.status, 'Rescheduled');
    return toBooking(state, booking);
  }),
  route('PATCH', 'bookings/:id/:action', ({ state, params }) => {
    const booking = findBooking(state, params.id);
    const status = ACTIONS[params.action ?? ''];
    if (!status) throw new DemoError(404, 'Unknown action');
    changeStatus(booking, status);
    return toBooking(state, booking);
  }),
  route('GET', 'availability', availability),
];
