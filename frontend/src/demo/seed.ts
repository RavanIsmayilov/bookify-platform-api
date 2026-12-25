import { DateTime } from 'luxon';
import type { BookingStatus, Staff } from '@/api/types';
import { toUtc } from '@/lib/time';
import { openWindows } from '@/lib/working-hours';
import { findSlots } from './availability';
import { createCatalog, ZONE } from './catalog';
import { createRandom, pick, type Random } from './random';
import type { DemoBooking, DemoState } from './state';

const PAST_DAYS = 90;
const FUTURE_DAYS = 24;
const PAUSES = [0, 0, 30, 30, 45, 60, 90];

function chooseStatus(random: Random, start: DateTime, end: DateTime, now: DateTime) {
  const roll = random();
  if (end <= now) return roll < 0.86 ? 'COMPLETED' : roll < 0.93 ? 'NO_SHOW' : 'CANCELLED';
  if (start <= now) return 'IN_PROGRESS';
  if (start.diff(now, 'hours').hours < 12) return 'CONFIRMED';
  return roll < 0.2 ? 'PENDING' : 'CONFIRMED';
}

function historyOf(id: string, status: BookingStatus, createdAt: string, lastChange: string) {
  const booked = { id: `${id}-1`, fromStatus: null, toStatus: 'PENDING' as const, reason: null };
  if (status === 'PENDING') return [{ ...booked, createdAt }];
  return [
    { ...booked, createdAt },
    {
      ...booked,
      id: `${id}-2`,
      fromStatus: 'PENDING' as const,
      toStatus: status,
      createdAt: lastChange,
    },
  ];
}

function fillDay(state: DemoState, random: Random, member: Staff, day: DateTime, now: DateTime) {
  const isFar = day.diff(now, 'days').days > 7;
  for (const window of openWindows(day, member.id, state.schedules, state.exceptions)) {
    let cursor = DateTime.fromMillis(window.start, { zone: ZONE }).plus({
      minutes: pick(random, PAUSES),
    });
    while (true) {
      const { serviceId } = pick(random, member.serviceAssignments);
      const service = state.services.find(({ id }) => id === serviceId);
      if (!service) break;
      const end = cursor.plus({ minutes: service.durationMinutes });
      if (end.toMillis() > window.end) break;
      if (!isFar || random() < 0.45) {
        const id = `booking-${state.bookings.length + 1}`;
        const status = chooseStatus(random, cursor, end, now);
        const planned = cursor.minus({ hours: 20 + Math.floor(random() * 120) });
        const createdAt = toUtc(planned < now ? planned : now.minus({ hours: 5 }));
        const lastChange = toUtc(end < now ? end : now.minus({ hours: 4 }));
        const booking: DemoBooking = {
          id,
          bookingNumber: `BK-${(state.bookings.length + 48_211).toString(36).toUpperCase()}`,
          branchId: window.branchId,
          customerId: pick(random, state.customers).id,
          staffId: member.id,
          serviceId,
          startAt: toUtc(cursor),
          serviceEndAt: toUtc(end),
          blockedFrom: toUtc(cursor),
          blockedUntil: toUtc(end),
          status,
          source: status === 'PENDING' ? 'CUSTOMER' : 'ADMIN',
          customerNotes: null,
          price: service.price,
          currency: service.currency,
          cancellationReason: status === 'CANCELLED' ? 'Customer asked to cancel' : null,
          version: 1,
          createdAt,
          history: historyOf(id, status, createdAt, lastChange),
        };
        state.bookings.push(booking);
      }
      cursor = end.plus({ minutes: pick(random, PAUSES) });
    }
  }
}

function addHold(state: DemoState, now: DateTime) {
  const slot = findSlots(state, {
    branchId: 'branch-main',
    serviceId: 'massage',
    staffId: 'leyla',
    from: now.startOf('day').plus({ days: 1 }),
    days: 10,
    now,
  }).at(0)?.slots[0];
  if (!slot) return;
  state.holds.push({
    id: 'hold-1',
    token: 'hold-1',
    staffId: slot.staffId,
    branchId: 'branch-main',
    serviceId: 'massage',
    startAt: slot.startAt,
    blockedUntil: slot.endAt,
    expiresAt: toUtc(now.plus({ minutes: 9 })),
  });
}

export function createSeed(now = DateTime.now().setZone(ZONE)): DemoState {
  const state = createCatalog(now);
  const random = createRandom(Math.floor(now.startOf('day').toSeconds()));
  const today = now.startOf('day');
  for (let offset = -PAST_DAYS; offset <= FUTURE_DAYS; offset += 1) {
    for (const member of state.staff) {
      fillDay(state, random, member, today.plus({ days: offset }), now);
    }
  }
  addHold(state, now);
  return state;
}
