import { DateTime } from 'luxon';
import type { DayOfWeek } from '@/api/types';

export const WEEKDAYS: DayOfWeek[] = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
];

export const inZone = (iso: string, zone: string) => DateTime.fromISO(iso, { zone });
export const nowIn = (zone: string) => DateTime.now().setZone(zone);
export const isoDate = (date: DateTime) => date.toISODate() ?? '';
export const toUtc = (date: DateTime) => date.toUTC().toISO() ?? '';
export const weekdayOf = (date: DateTime) => WEEKDAYS[date.weekday - 1] ?? 'MONDAY';
export const clock = (date: DateTime) => date.toFormat('HH:mm');
export const longDay = (date: DateTime) => date.toFormat('cccc d LLLL');

export function weekLabel(start: DateTime, end: DateTime) {
  const first = start.hasSame(end, 'month') ? start.toFormat('d') : start.toFormat('d LLLL');
  return `${first} to ${end.toFormat('d LLLL')}`;
}

export function dayAndTime(iso: string, zone: string) {
  const date = inZone(iso, zone);
  return `${longDay(date)}, ${clock(date)}`;
}

export function atLocalTime(day: DateTime, time: string) {
  const [hour = 0, minute = 0] = time.split(':').map(Number);
  return day.set({ hour, minute, second: 0, millisecond: 0 });
}

export function minutesBetween(from: string, to: string) {
  return DateTime.fromISO(to).diff(DateTime.fromISO(from), 'minutes').minutes;
}

export function weekdayName(day: DayOfWeek) {
  return day.charAt(0) + day.slice(1).toLowerCase();
}
