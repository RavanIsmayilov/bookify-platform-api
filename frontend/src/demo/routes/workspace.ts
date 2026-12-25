import type { ScheduleException } from '@/api/types';
import { fullName } from '@/lib/format';
import { addCustomer, type ContactInput } from '../customers';
import { paginate, required, route } from '../http';
import { toBooking } from '../views';

const TOKENS = { accessToken: 'demo', refreshToken: 'demo' };

export const workspaceRoutes = [
  route('POST', 'auth/login', ({ state }) => ({ user: state.user, tokens: TOKENS })),
  route('POST', 'auth/refresh', () => TOKENS),
  route('POST', 'auth/logout', () => undefined),
  route('GET', 'auth/me', ({ state }) => state.user),
  route('GET', 'organizations/me', ({ state }) => state.organization),
  route('GET', 'branches', ({ state, query }) => paginate(state.branches, query)),
  route('GET', 'services', ({ state, query }) => paginate(state.services, query)),
  route('GET', 'staff', ({ state, query }) => paginate(state.staff, query)),
  route('GET', 'customers', ({ state, query }) => {
    const search = (query.get('search') ?? '').toLowerCase();
    const matches = state.customers.filter((customer) =>
      `${fullName(customer)} ${customer.phone} ${customer.email}`.toLowerCase().includes(search),
    );
    return paginate(
      matches.sort((a, b) => a.firstName.localeCompare(b.firstName)),
      query,
    );
  }),
  route('POST', 'customers', ({ state, body }) =>
    addCustomer(state, body as unknown as ContactInput),
  ),
  route('GET', 'customers/:id', ({ state, params }) =>
    required(
      state.customers.find(({ id }) => id === params.id),
      'Customer',
    ),
  ),
  route('GET', 'customers/:id/bookings', ({ state, params }) =>
    state.bookings
      .filter(({ customerId }) => customerId === params.id)
      .sort((a, b) => b.startAt.localeCompare(a.startAt))
      .map((booking) => toBooking(state, booking)),
  ),
  route('GET', 'schedules/weekly', ({ state }) => state.schedules),
  route('GET', 'schedules/exceptions', ({ state }) => state.exceptions),
  route('POST', 'schedules/exceptions', ({ state, body }) => {
    const exception = {
      branchId: null,
      reason: null,
      ...body,
      id: crypto.randomUUID(),
    } as ScheduleException;
    state.exceptions.push(exception);
    return exception;
  }),
  route('DELETE', 'schedules/exceptions/:id', ({ state, params }) => {
    state.exceptions = state.exceptions.filter(({ id }) => id !== params.id);
  }),
];
