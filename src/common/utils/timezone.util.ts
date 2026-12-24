import { DateTime, IANAZone } from 'luxon';
import { DayOfWeek } from '@prisma/client';

const DAY_OF_WEEK_ORDER: DayOfWeek[] = [
  DayOfWeek.MONDAY,
  DayOfWeek.TUESDAY,
  DayOfWeek.WEDNESDAY,
  DayOfWeek.THURSDAY,
  DayOfWeek.FRIDAY,
  DayOfWeek.SATURDAY,
  DayOfWeek.SUNDAY,
];

export function isValidIanaTimezone(timezone: string): boolean {
  return IANAZone.isValidZone(timezone);
}

/**
 * Luxon weekdays are 1 (Monday) through 7 (Sunday), matching DAY_OF_WEEK_ORDER's
 * zero-based index + 1. This mapping is the single source of truth so schedule
 * validation and the availability engine never disagree on weekday numbering.
 */
export function dayOfWeekFromLuxonWeekday(weekday: number): DayOfWeek {
  return DAY_OF_WEEK_ORDER[weekday - 1];
}

export function luxonWeekdayFromDayOfWeek(dayOfWeek: DayOfWeek): number {
  return DAY_OF_WEEK_ORDER.indexOf(dayOfWeek) + 1;
}

/**
 * Combines a local calendar date, a "HH:mm" local time string, and an IANA
 * timezone into an absolute UTC instant. This is the only place local wall-clock
 * time should ever be converted to UTC — it correctly handles DST transitions
 * because Luxon resolves the wall-clock time against the zone's actual offset
 * for that specific date, rather than a fixed offset.
 */
export function localTimeToUtc(isoDate: string, localTime: string, timezone: string): DateTime {
  const [hour, minute] = localTime.split(':').map(Number);
  return DateTime.fromISO(isoDate, { zone: timezone })
    .set({
      hour,
      minute,
      second: 0,
      millisecond: 0,
    })
    .toUTC();
}

export function utcToTimezone(date: Date, timezone: string): DateTime {
  return DateTime.fromJSDate(date, { zone: 'utc' }).setZone(timezone);
}

export function nowInTimezone(timezone: string): DateTime {
  return DateTime.now().setZone(timezone);
}

export function parseLocalTimeToMinutes(localTime: string): number {
  const [hour, minute] = localTime.split(':').map(Number);
  return hour * 60 + minute;
}

export function minutesToLocalTime(minutes: number): string {
  const hour = Math.floor(minutes / 60)
    .toString()
    .padStart(2, '0');
  const minute = (minutes % 60).toString().padStart(2, '0');
  return `${hour}:${minute}`;
}
