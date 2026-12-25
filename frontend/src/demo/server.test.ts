import { DateTime } from 'luxon';
import { beforeEach, describe, expect, it } from 'vitest';
import { overlaps } from '@/lib/intervals';
import { ZONE } from './catalog';
import { createSeed } from './seed';
import { handleRequest } from './server';
import type { DemoState } from './state';

let state: DemoState;

const call = async (method: string, path: string, body?: object) => {
  const response = handleRequest(state, `/api/v1/${path}`, { method, body: JSON.stringify(body) });
  const payload = response.status === 204 ? null : await response.json();
  return { status: response.status, data: payload?.data, error: payload?.error };
};

const today = DateTime.now().setZone(ZONE);
const range = `dateFrom=${today.toISODate()}&dateTo=${today.plus({ days: 13 }).toISODate()}`;
const page = 'public/organizations/acme-wellness';

beforeEach(() => {
  state = createSeed();
});

describe('demo server', () => {
  it('never double-books a specialist in the sample data', () => {
    const active = state.bookings.filter(
      ({ status }) => !['CANCELLED', 'NO_SHOW'].includes(status),
    );
    for (const [, bookings] of Map.groupBy(active, ({ staffId }) => staffId)) {
      const sorted = bookings
        .map(({ startAt, serviceEndAt }) => ({
          start: Date.parse(startAt),
          end: Date.parse(serviceEndAt),
        }))
        .sort((a, b) => a.start - b.start);
      sorted.slice(1).forEach((next, index) => {
        expect(overlaps(sorted[index] ?? next, next)).toBe(false);
      });
    }
  });

  it('takes a booking from a free slot to an unconfirmed booking', async () => {
    const query = `branchId=branch-main&serviceId=massage&staffId=leyla&${range}`;
    const slots = await call('GET', `${page}/availability?${query}`);
    const slot = slots.data[0].slots[0];
    const choice = { ...slot, branchId: 'branch-main', serviceId: 'massage' };
    const hold = await call('POST', `${page}/holds`, choice);
    const receipt = await call('POST', `${page}/bookings/confirm`, {
      holdToken: hold.data.token,
      firstName: 'Test',
      lastName: 'Person',
      phone: '+994500000000',
    });
    expect(receipt.data).toMatchObject({ status: 'PENDING', startAt: slot.startAt });

    const clash = await call('POST', 'bookings', { ...choice, customerId: 'customer-1' });
    expect(clash.status).toBe(409);
  });

  it('answers unknown addresses with an error', async () => {
    expect((await call('GET', 'nowhere')).status).toBe(404);
  });
});
