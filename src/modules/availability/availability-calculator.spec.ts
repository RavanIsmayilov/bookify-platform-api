import { DayOfWeek } from '@prisma/client';

import { calculateAvailability } from './availability-calculator';
import { AvailabilityCalculationInput } from './availability.types';

// 2026-01-05 is a Monday; Baku is UTC+4 all year.
function input(
  overrides: Partial<AvailabilityCalculationInput> = {},
): AvailabilityCalculationInput {
  return {
    branchTimezone: 'Asia/Baku',
    dateFrom: '2026-01-05',
    dateTo: '2026-01-05',
    slotIntervalMinutes: 60,
    minBookingNoticeMinutes: 0,
    maxAdvanceBookingDays: 90,
    now: new Date('2026-01-01T00:00:00Z'),
    staffCandidates: [
      {
        staffId: 'staff-1',
        displayName: 'Aysel',
        durationMinutes: 60,
        bufferBeforeMinutes: 0,
        bufferAfterMinutes: 0,
      },
    ],
    weeklySchedules: [
      {
        staffId: 'staff-1',
        dayOfWeek: DayOfWeek.MONDAY,
        startLocalTime: '09:00',
        endLocalTime: '12:00',
        effectiveFrom: new Date('2025-01-01T00:00:00Z'),
        effectiveUntil: null,
      },
    ],
    staffExceptions: [],
    branchExceptions: [],
    blockedWindows: [],
    ...overrides,
  };
}

const starts = (value: AvailabilityCalculationInput): string[] =>
  calculateAvailability(value).flatMap((group) => group.slots.map((slot) => slot.startAt));

describe('calculateAvailability', () => {
  it('returns slots in UTC for branch-local working hours', () => {
    expect(starts(input())).toEqual([
      '2026-01-05T05:00:00.000Z',
      '2026-01-05T06:00:00.000Z',
      '2026-01-05T07:00:00.000Z',
    ]);
  });

  it('removes a slot that is already booked', () => {
    const blockedWindows = [
      {
        staffId: 'staff-1',
        blockedFrom: new Date('2026-01-05T06:00:00Z'),
        blockedUntil: new Date('2026-01-05T07:00:00Z'),
      },
    ];
    expect(starts(input({ blockedWindows }))).toEqual([
      '2026-01-05T05:00:00.000Z',
      '2026-01-05T07:00:00.000Z',
    ]);
  });

  it('respects the minimum booking notice', () => {
    expect(
      starts(input({ now: new Date('2026-01-05T05:30:00Z'), minBookingNoticeMinutes: 60 })),
    ).toEqual(['2026-01-05T07:00:00.000Z']);
  });

  it('returns nothing on a day without a schedule', () => {
    expect(calculateAvailability(input({ dateFrom: '2026-01-06', dateTo: '2026-01-06' }))).toEqual(
      [],
    );
  });
});
