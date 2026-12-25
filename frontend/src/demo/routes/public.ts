import { DateTime } from 'luxon';
import { toUtc } from '@/lib/time';
import { addCustomer, type ContactInput } from '../customers';
import { DemoError, required, route } from '../http';
import { findService } from '../views';
import { addBooking, availability } from './bookings';

const BASE = 'public/organizations/:slug';
const HOLD_MINUTES = 10;

export const publicRoutes = [
  route('GET', BASE, ({ state, params }) => {
    if (params.slug !== state.organization.slug) throw new DemoError(404, 'Page was not found');
    return state.organization;
  }),
  route('GET', `${BASE}/branches`, ({ state }) => state.branches),
  route('GET', `${BASE}/services`, ({ state, query }) =>
    state.services.filter(({ branchIds }) => branchIds.includes(query.get('branchId') ?? '')),
  ),
  route('GET', `${BASE}/staff`, ({ state, query }) =>
    state.staff.filter(
      ({ branchAssignments, serviceAssignments }) =>
        branchAssignments.some(({ branchId }) => branchId === query.get('branchId')) &&
        serviceAssignments.some(({ serviceId }) => serviceId === query.get('serviceId')),
    ),
  ),
  route('GET', `${BASE}/availability`, availability),
  route('POST', `${BASE}/holds`, ({ state, body }) => {
    const { branchId, serviceId, staffId, startAt } = body as Record<string, string>;
    const start = DateTime.fromISO(startAt ?? '');
    const { durationMinutes } = findService(state, serviceId ?? '');
    const id = crypto.randomUUID();
    const hold = {
      id,
      token: id,
      branchId: branchId ?? '',
      serviceId: serviceId ?? '',
      staffId: staffId ?? '',
      startAt: toUtc(start),
      blockedUntil: toUtc(start.plus({ minutes: durationMinutes })),
      expiresAt: toUtc(DateTime.now().plus({ minutes: HOLD_MINUTES })),
    };
    state.holds.push(hold);
    return hold;
  }),
  route('DELETE', `${BASE}/holds/:token`, ({ state, params }) => {
    state.holds = state.holds.filter(({ token }) => token !== params.token);
  }),
  route('POST', `${BASE}/bookings/confirm`, ({ state, body }) => {
    const hold = required(
      state.holds.find(({ token }) => token === body.holdToken),
      'This time',
    );
    const customer = addCustomer(state, body as unknown as ContactInput);
    const { branchId, serviceId, staffId, startAt } = hold;
    const booking = addBooking(
      state,
      { branchId, serviceId, staffId, startAt, customerId: customer.id },
      'PENDING',
      hold.id,
    );
    state.holds = state.holds.filter(({ id }) => id !== hold.id);
    return booking;
  }),
];
