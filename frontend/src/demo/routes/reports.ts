import { inZone } from '@/lib/time';
import { ZONE } from '../catalog';
import { type DemoRequest, paginate, route } from '../http';
import type { DemoBooking } from '../state';
import { toBooking } from '../views';

const EARNING = new Set(['COMPLETED', 'CONFIRMED', 'CHECKED_IN', 'IN_PROGRESS']);

type DateField = 'createdAt' | 'startAt' | 'serviceEndAt';

function within({ state, query }: DemoRequest, field: DateField) {
  const from = query.get('from') ?? '';
  const to = query.get('to') ?? '9999';
  return state.bookings.filter((booking) => booking[field] >= from && booking[field] <= to);
}

function countBy<Key>(bookings: DemoBooking[], keyOf: (booking: DemoBooking) => Key) {
  return [...Map.groupBy(bookings, keyOf)].map(([key, group]) => ({ key, group }));
}

const sum = (bookings: DemoBooking[]) =>
  bookings.reduce((total, { price }) => total + Number(price), 0);

function exportCsv(request: DemoRequest) {
  const rows = within(request, 'createdAt')
    .sort((a, b) => a.startAt.localeCompare(b.startAt))
    .map((booking) => toBooking(request.state, booking))
    .map((booking) =>
      [
        booking.bookingNumber,
        booking.startAt,
        booking.status,
        booking.service.name,
        booking.staff.displayName,
        booking.branch.name,
        booking.price,
        booking.currency,
      ]
        .map((value) => `"${value}"`)
        .join(','),
    );
  const csv = ['bookingNumber,startAt,status,service,staff,branch,price,currency', ...rows];
  return new Blob([csv.join('\n')], { type: 'text/csv' });
}

export const reportRoutes = [
  route('GET', 'reports/bookings-by-status', (request) =>
    countBy(within(request, 'createdAt'), ({ status }) => status).map(({ key, group }) => ({
      status: key,
      count: group.length,
    })),
  ),
  route('GET', 'reports/service-popularity', (request) =>
    countBy(within(request, 'createdAt'), ({ serviceId }) => serviceId).map(({ key, group }) => ({
      serviceId: key,
      serviceName: request.state.services.find(({ id }) => id === key)?.name,
      count: group.length,
    })),
  ),
  route('GET', 'reports/staff-utilization', (request) =>
    countBy(
      within(request, 'startAt').filter(({ status }) => EARNING.has(status)),
      ({ staffId }) => staffId,
    ).map(({ key, group }) => ({
      staffId: key,
      staffName: request.state.staff.find(({ id }) => id === key)?.displayName,
      bookingCount: group.length,
      revenue: String(sum(group)),
    })),
  ),
  route('GET', 'reports/busiest-hours', (request) =>
    countBy(within(request, 'startAt'), ({ startAt }) => inZone(startAt, ZONE).hour).map(
      ({ key, group }) => ({ hourOfDay: key, count: group.length }),
    ),
  ),
  route('GET', 'reports/revenue', (request) => {
    const paid = within(request, 'serviceEndAt').filter(({ status }) => status === 'COMPLETED');
    return { grossRevenue: String(sum(paid)), refunded: '0', paymentCount: paid.length };
  }),
  route('GET', 'reports/expiring-holds', ({ state, query }) =>
    paginate(
      state.holds.filter(({ expiresAt }) => Date.parse(expiresAt) > Date.now()),
      query,
    ),
  ),
  route('GET', 'reports/export/bookings.csv', exportCsv),
];
