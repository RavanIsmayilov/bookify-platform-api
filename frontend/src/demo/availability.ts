import { DateTime } from 'luxon';
import type { Slot, SlotDay } from '@/api/types';
import { overlaps } from '@/lib/intervals';
import { isoDate, toUtc } from '@/lib/time';
import { openWindows } from '@/lib/working-hours';
import type { DemoService, DemoState } from './state';

const STEP_MINUTES = 15;
const NOTICE_MINUTES = 30;
const FREE_STATUSES = new Set(['CANCELLED', 'NO_SHOW']);

interface SlotRequest {
  branchId: string;
  serviceId: string;
  staffId?: string;
  from: DateTime;
  days: number;
  now: DateTime;
}

export function blockedTimes(state: DemoState, staffId: string, ignoreId?: string) {
  const now = Date.now();
  const bookings = state.bookings.filter(
    (booking) =>
      booking.staffId === staffId && booking.id !== ignoreId && !FREE_STATUSES.has(booking.status),
  );
  const holds = state.holds.filter(
    (hold) => hold.staffId === staffId && hold.id !== ignoreId && Date.parse(hold.expiresAt) > now,
  );
  return [
    ...bookings.map(({ blockedFrom, blockedUntil }) => ({
      start: Date.parse(blockedFrom),
      end: Date.parse(blockedUntil),
    })),
    ...holds.map(({ startAt, blockedUntil }) => ({
      start: Date.parse(startAt),
      end: Date.parse(blockedUntil),
    })),
  ];
}

function slotsOn(state: DemoState, request: SlotRequest, service: DemoService, day: DateTime) {
  const earliest = request.now.plus({ minutes: NOTICE_MINUTES }).toMillis();
  const length = service.durationMinutes * 60_000;
  const candidates = state.staff.filter(
    ({ id, serviceAssignments }) =>
      (!request.staffId || id === request.staffId) &&
      serviceAssignments.some(({ serviceId }) => serviceId === service.id),
  );
  return candidates.flatMap((member) => {
    const blocked = blockedTimes(state, member.id);
    return openWindows(day, member.id, state.schedules, state.exceptions)
      .filter(({ branchId }) => branchId === request.branchId)
      .flatMap((window) => {
        const slots: Slot[] = [];
        for (
          let start = window.start;
          start + length <= window.end;
          start += STEP_MINUTES * 60_000
        ) {
          const slot = { start, end: start + length };
          if (start < earliest || blocked.some((other) => overlaps(slot, other))) continue;
          slots.push({
            staffId: member.id,
            staffDisplayName: member.displayName,
            startAt: toUtc(DateTime.fromMillis(slot.start)),
            endAt: toUtc(DateTime.fromMillis(slot.end)),
          });
        }
        return slots;
      });
  });
}

export function findSlots(state: DemoState, request: SlotRequest): SlotDay[] {
  const service = state.services.find(({ id }) => id === request.serviceId);
  if (!service) return [];
  return Array.from({ length: request.days }, (_, index) => request.from.plus({ days: index }))
    .map((day) => ({
      date: isoDate(day),
      slots: slotsOn(state, request, service, day).sort((a, b) =>
        a.startAt.localeCompare(b.startAt),
      ),
    }))
    .filter(({ slots }) => slots.length > 0);
}
