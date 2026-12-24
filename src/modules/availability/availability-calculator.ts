import { DateTime } from 'luxon';

import {
  HalfOpenInterval,
  mergeIntervals,
  subtractIntervals,
} from '../../common/utils/interval.util';
import { dayOfWeekFromLuxonWeekday, localTimeToUtc } from '../../common/utils/timezone.util';

import {
  AvailabilityCalculationInput,
  AvailabilityDateGroup,
  AvailabilitySlot,
  ExceptionWindow,
} from './availability.types';

/**
 * Pure, deterministic availability calculation. Takes pre-fetched database
 * rows (no I/O here) and returns bookable slots grouped by branch-local
 * calendar date. Kept side-effect free so the algorithm can be reasoned about
 * and exercised independently of Prisma/HTTP concerns.
 *
 * All internal interval arithmetic happens in UTC using half-open intervals
 * [start, end). Local wall-clock times are only ever converted to UTC via
 * `localTimeToUtc`, which resolves DST correctly for the given date.
 */
export function calculateAvailability(
  input: AvailabilityCalculationInput,
): AvailabilityDateGroup[] {
  const groups: AvailabilityDateGroup[] = [];
  const earliestBookable = DateTime.fromJSDate(input.now).plus({
    minutes: input.minBookingNoticeMinutes,
  });
  const latestBookable = DateTime.fromJSDate(input.now).plus({ days: input.maxAdvanceBookingDays });

  const branchExceptionIntervals = toIntervals(input.branchExceptions);

  let cursor = DateTime.fromISO(input.dateFrom, { zone: input.branchTimezone }).startOf('day');
  const endDate = DateTime.fromISO(input.dateTo, { zone: input.branchTimezone }).startOf('day');

  while (cursor <= endDate) {
    const isoDate = cursor.toISODate() as string;
    const dayOfWeek = dayOfWeekFromLuxonWeekday(cursor.weekday);
    const daySlots: AvailabilitySlot[] = [];

    for (const staff of input.staffCandidates) {
      const applicableSchedules = input.weeklySchedules.filter(
        (schedule) =>
          schedule.staffId === staff.staffId &&
          schedule.dayOfWeek === dayOfWeek &&
          isDateWithinEffectiveRange(cursor, schedule.effectiveFrom, schedule.effectiveUntil),
      );

      if (applicableSchedules.length === 0) {
        continue;
      }

      const staffExceptionIntervals = toIntervals(
        input.staffExceptions.filter((exception) => exception.staffId === staff.staffId),
      );

      const workingIntervals = mergeIntervals(
        applicableSchedules.map((schedule) => ({
          start: localTimeToUtc(isoDate, schedule.startLocalTime, input.branchTimezone).toJSDate(),
          end: localTimeToUtc(isoDate, schedule.endLocalTime, input.branchTimezone).toJSDate(),
        })),
      );

      const blockingIntervals = [
        ...staffExceptionIntervals,
        ...branchExceptionIntervals,
        ...input.blockedWindows
          .filter((window) => window.staffId === staff.staffId)
          .map((window) => ({ start: window.blockedFrom, end: window.blockedUntil })),
      ];

      for (const workingInterval of workingIntervals) {
        const availableWindows = subtractIntervals(workingInterval, blockingIntervals);

        for (const window of availableWindows) {
          daySlots.push(
            ...generateSlotsInWindow(window, staff, {
              slotIntervalMinutes: input.slotIntervalMinutes,
              earliestBookable,
              latestBookable,
            }),
          );
        }
      }
    }

    daySlots.sort((a, b) =>
      a.startAt < b.startAt ? -1 : a.startAt > b.startAt ? 1 : a.staffId.localeCompare(b.staffId),
    );

    if (daySlots.length > 0) {
      groups.push({ date: isoDate, slots: dedupeSlots(daySlots) });
    }

    cursor = cursor.plus({ days: 1 });
  }

  return groups;
}

function generateSlotsInWindow(
  window: HalfOpenInterval,
  staff: {
    staffId: string;
    displayName: string;
    durationMinutes: number;
    bufferBeforeMinutes: number;
    bufferAfterMinutes: number;
  },
  options: { slotIntervalMinutes: number; earliestBookable: DateTime; latestBookable: DateTime },
): AvailabilitySlot[] {
  const slots: AvailabilitySlot[] = [];
  const totalBlockedMinutes =
    staff.bufferBeforeMinutes + staff.durationMinutes + staff.bufferAfterMinutes;

  let candidateStart = DateTime.fromJSDate(window.start);
  const windowEnd = DateTime.fromJSDate(window.end);

  while (candidateStart.plus({ minutes: totalBlockedMinutes }) <= windowEnd) {
    const appointmentStart = candidateStart.plus({ minutes: staff.bufferBeforeMinutes });
    const appointmentEnd = appointmentStart.plus({ minutes: staff.durationMinutes });

    const isFarEnoughInFuture = appointmentStart >= options.earliestBookable;
    const isWithinAdvanceWindow = appointmentStart <= options.latestBookable;

    if (isFarEnoughInFuture && isWithinAdvanceWindow) {
      slots.push({
        staffId: staff.staffId,
        staffDisplayName: staff.displayName,
        startAt: appointmentStart.toUTC().toISO() as string,
        endAt: appointmentEnd.toUTC().toISO() as string,
      });
    }

    candidateStart = candidateStart.plus({ minutes: options.slotIntervalMinutes });
  }

  return slots;
}

function dedupeSlots(slots: AvailabilitySlot[]): AvailabilitySlot[] {
  const seen = new Set<string>();
  return slots.filter((slot) => {
    const key = `${slot.staffId}|${slot.startAt}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function toIntervals(exceptions: ExceptionWindow[]): HalfOpenInterval[] {
  return exceptions.map((exception) => ({ start: exception.startAt, end: exception.endAt }));
}

function isDateWithinEffectiveRange(date: DateTime, from: Date, until: Date | null): boolean {
  const fromDate = DateTime.fromJSDate(from).startOf('day');
  if (date < fromDate) return false;
  if (until) {
    const untilDate = DateTime.fromJSDate(until).startOf('day');
    if (date > untilDate) return false;
  }
  return true;
}
