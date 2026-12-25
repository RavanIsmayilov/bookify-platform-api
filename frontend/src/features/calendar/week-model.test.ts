import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';
import type { Booking, ScheduleException, WeeklySchedule } from '@/api/types';
import { clock } from '@/lib/time';
import { buildWeek, largestGap, type WeekInput } from './week-model';

const zone = 'Asia/Baku';
const start = DateTime.fromISO('2027-01-11', { zone });

const schedule = (dayOfWeek: WeeklySchedule['dayOfWeek']): WeeklySchedule => ({
  id: dayOfWeek,
  staffId: 'leyla',
  branchId: 'main',
  dayOfWeek,
  startLocalTime: '09:00',
  endLocalTime: '13:00',
  effectiveFrom: '2027-01-01T00:00:00.000Z',
  effectiveUntil: null,
});

const booking = (from: string, to: string, status: Booking['status'] = 'CONFIRMED') => {
  const startAt = DateTime.fromISO(from, { zone }).toUTC().toISO() ?? '';
  const serviceEndAt = DateTime.fromISO(to, { zone }).toUTC().toISO() ?? '';
  return {
    id: from,
    status,
    startAt,
    serviceEndAt,
    blockedFrom: startAt,
    blockedUntil: serviceEndAt,
  } as Booking;
};

const input = (overrides: Partial<WeekInput> = {}): WeekInput => ({
  start,
  now: start.toMillis(),
  staffId: 'leyla',
  schedules: [schedule('MONDAY'), schedule('TUESDAY')],
  exceptions: [],
  bookings: [],
  holds: [],
  ...overrides,
});

const gapsOf = (week: ReturnType<typeof buildWeek>, index: number) =>
  week.days[index]?.gaps.map(({ start: from, end }) =>
    [from, end].map((time) => clock(DateTime.fromMillis(time, { zone }))).join('-'),
  );

describe('buildWeek', () => {
  it('leaves gaps around bookings and ignores cancelled ones', () => {
    const week = buildWeek(
      input({
        bookings: [
          booking('2027-01-11T10:00', '2027-01-11T11:00'),
          booking('2027-01-12T09:00', '2027-01-12T13:00', 'CANCELLED'),
        ],
      }),
    );
    expect(gapsOf(week, 0)).toEqual(['09:00-10:00', '11:00-13:00']);
    expect(gapsOf(week, 1)).toEqual(['09:00-13:00']);
    expect(week.freeMinutes).toBe(420);
  });

  it('does not offer time that has passed', () => {
    const now = start.set({ hour: 11, minute: 30 }).toMillis();
    expect(gapsOf(buildWeek(input({ now })), 0)).toEqual(['11:30-13:00']);
  });

  it('names the reason when the whole day is closed', () => {
    const vacation: ScheduleException = {
      id: 'vacation',
      staffId: 'leyla',
      branchId: null,
      type: 'VACATION',
      startAt: start.toUTC().toISO() ?? '',
      endAt: start.endOf('day').toUTC().toISO() ?? '',
      reason: null,
    };
    const week = buildWeek(input({ exceptions: [vacation] }));
    expect(week.days[0]?.closure).toBe('On vacation');
    expect(week.days[2]?.closure).toBe('Not working');
  });

  it('shows the weekend only when someone works on it', () => {
    expect(buildWeek(input()).days).toHaveLength(5);
    expect(buildWeek(input({ schedules: [schedule('SATURDAY')] })).days).toHaveLength(6);
  });

  it('finds the longest opening', () => {
    const week = buildWeek(input({ bookings: [booking('2027-01-11T10:00', '2027-01-11T11:00')] }));
    expect(largestGap(week)?.date.toISODate()).toBe('2027-01-12');
  });
});
