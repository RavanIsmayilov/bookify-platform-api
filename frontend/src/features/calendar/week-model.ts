import type { DateTime } from 'luxon';
import type { ActiveHold, Booking, ScheduleException, WeeklySchedule } from '@/api/types';
import { lengthInMinutes, overlaps, subtractAll } from '@/lib/intervals';
import { weekdayOf } from '@/lib/time';
import { exceptionsFor, openWindows, scheduledWindows, type WorkWindow } from '@/lib/working-hours';

const SHORTEST_GAP_MINUTES = 30;
const DEFAULT_HOURS = { first: 9, last: 18 };

export interface CalendarDay {
  date: DateTime;
  gaps: WorkWindow[];
  bookings: Booking[];
  holds: ActiveHold[];
  closure: string | null;
}

export interface CalendarWeek {
  days: CalendarDay[];
  firstHour: number;
  lastHour: number;
  freeMinutes: number;
}

export interface WeekInput {
  start: DateTime;
  now: number;
  staffId: string;
  schedules: WeeklySchedule[];
  exceptions: ScheduleException[];
  bookings: Booking[];
  holds: ActiveHold[];
}

const HIDDEN = new Set(['CANCELLED', 'NO_SHOW']);

const CLOSURE_LABELS: Record<ScheduleException['type'], string> = {
  DAY_OFF: 'Day off',
  CUSTOM_WORKING_INTERVAL: 'Not available',
  BREAK: 'Break',
  VACATION: 'On vacation',
  BRANCH_CLOSURE: 'Closed',
  ORGANIZATION_HOLIDAY: 'Holiday',
};

export const closureLabel = (exception: ScheduleException) =>
  exception.reason ?? CLOSURE_LABELS[exception.type];

function startsOn(day: DateTime, iso: string) {
  const time = Date.parse(iso);
  return time >= day.toMillis() && time < day.plus({ days: 1 }).toMillis();
}

function freeGaps(windows: WorkWindow[], bookings: Booking[], holds: ActiveHold[], now: number) {
  const blocked = [
    { start: 0, end: now },
    ...bookings.map(({ blockedFrom, blockedUntil }) => ({
      start: Date.parse(blockedFrom),
      end: Date.parse(blockedUntil),
    })),
    ...holds.map(({ startAt, blockedUntil }) => ({
      start: Date.parse(startAt),
      end: Date.parse(blockedUntil),
    })),
  ];
  return windows
    .flatMap((window) => subtractAll(window, blocked))
    .filter((gap) => lengthInMinutes(gap) >= SHORTEST_GAP_MINUTES);
}

function findClosure(day: DateTime, input: WeekInput) {
  const scheduled = scheduledWindows(day, input.staffId, input.schedules);
  if (scheduled.length === 0) return 'Not working';
  if (openWindows(day, input.staffId, input.schedules, input.exceptions).length > 0) return null;
  const exception = scheduled
    .flatMap((window) =>
      exceptionsFor(input.staffId, window.branchId, input.exceptions).filter(({ startAt, endAt }) =>
        overlaps(window, { start: Date.parse(startAt), end: Date.parse(endAt) }),
      ),
    )
    .at(0);
  return exception ? closureLabel(exception) : 'Not working';
}

function buildDay(date: DateTime, input: WeekInput): CalendarDay {
  const bookings = input.bookings.filter(
    (booking) => !HIDDEN.has(booking.status) && startsOn(date, booking.startAt),
  );
  const holds = input.holds.filter(
    (hold) =>
      hold.staffId === input.staffId &&
      Date.parse(hold.expiresAt) > input.now &&
      startsOn(date, hold.startAt),
  );
  const windows = openWindows(date, input.staffId, input.schedules, input.exceptions);
  return {
    date,
    bookings,
    holds,
    gaps: freeGaps(windows, bookings, holds, input.now),
    closure: bookings.length > 0 ? null : findClosure(date, input),
  };
}

function hourRange(input: WeekInput, days: CalendarDay[]) {
  const spans = days.flatMap(({ date, bookings }) => [
    ...scheduledWindows(date, input.staffId, input.schedules),
    ...bookings.map(({ startAt, serviceEndAt }) => ({
      start: Date.parse(startAt),
      end: Date.parse(serviceEndAt),
    })),
  ]);
  if (spans.length === 0) return DEFAULT_HOURS;
  const local = (time: number) => {
    const date = input.start.plus({ milliseconds: time - input.start.toMillis() });
    return date.hour + date.minute / 60;
  };
  return {
    first: Math.floor(Math.min(...spans.map(({ start }) => local(start)))),
    last: Math.ceil(Math.max(...spans.map(({ end }) => local(end) || 24))),
  };
}

function isShown(date: DateTime, input: WeekInput) {
  const weekday = weekdayOf(date);
  return (
    date.weekday <= 5 ||
    input.schedules.some(({ dayOfWeek }) => dayOfWeek === weekday) ||
    input.bookings.some(({ startAt }) => startsOn(date, startAt))
  );
}

export function buildWeek(input: WeekInput): CalendarWeek {
  const days = Array.from({ length: 7 }, (_, index) => input.start.plus({ days: index }))
    .filter((date) => isShown(date, input))
    .map((date) => buildDay(date, input));
  const { first, last } = hourRange(input, days);
  return {
    days,
    firstHour: first,
    lastHour: last,
    freeMinutes: days
      .flatMap(({ gaps }) => gaps)
      .reduce((total, gap) => total + lengthInMinutes(gap), 0),
  };
}

export function largestGap(week: CalendarWeek) {
  return week.days
    .flatMap(({ date, gaps }) => gaps.map((gap) => ({ date, gap })))
    .reduce<{ date: DateTime; gap: WorkWindow } | null>(
      (best, next) =>
        !best || lengthInMinutes(next.gap) > lengthInMinutes(best.gap) ? next : best,
      null,
    );
}
