import type { DateTime } from 'luxon';
import type { ScheduleException, WeeklySchedule } from '@/api/types';
import { type Interval, subtractAll } from './intervals';
import { atLocalTime, isoDate, weekdayOf } from './time';

export interface WorkWindow extends Interval {
  branchId: string;
}

const toInterval = ({ startAt, endAt }: { startAt: string; endAt: string }): Interval => ({
  start: Date.parse(startAt),
  end: Date.parse(endAt),
});

function isInForce(schedule: WeeklySchedule, date: string) {
  const from = schedule.effectiveFrom.slice(0, 10);
  const until = schedule.effectiveUntil?.slice(0, 10);
  return date >= from && (!until || date <= until);
}

export function scheduledWindows(
  day: DateTime,
  staffId: string,
  schedules: WeeklySchedule[],
): WorkWindow[] {
  const weekday = weekdayOf(day);
  const date = isoDate(day);
  return schedules
    .filter(
      (schedule) =>
        schedule.staffId === staffId && schedule.dayOfWeek === weekday && isInForce(schedule, date),
    )
    .map((schedule) => ({
      branchId: schedule.branchId,
      start: atLocalTime(day, schedule.startLocalTime).toMillis(),
      end: atLocalTime(day, schedule.endLocalTime).toMillis(),
    }))
    .sort((a, b) => a.start - b.start);
}

export function exceptionsFor(
  staffId: string,
  branchId: string,
  exceptions: ScheduleException[],
): ScheduleException[] {
  return exceptions.filter((exception) => {
    if (exception.staffId) return exception.staffId === staffId;
    return exception.branchId === null || exception.branchId === branchId;
  });
}

export function openWindows(
  day: DateTime,
  staffId: string,
  schedules: WeeklySchedule[],
  exceptions: ScheduleException[],
): WorkWindow[] {
  return scheduledWindows(day, staffId, schedules).flatMap((window) =>
    subtractAll(window, exceptionsFor(staffId, window.branchId, exceptions).map(toInterval)),
  );
}
