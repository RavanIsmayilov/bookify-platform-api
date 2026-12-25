import { useQuery } from '@tanstack/react-query';
import { DateTime } from 'luxon';
import { bookingsQuery, holdsQuery } from '@/api/bookings';
import { exceptionsQuery, weeklySchedulesQuery } from '@/api/schedules';
import { useWorkspace } from '@/app/workspace';
import { nowIn, toUtc, weekdayOf } from '@/lib/time';
import { useNow } from '@/lib/use-now';
import { buildWeek } from './week-model';

function resolveWeek(week: string | undefined, zone: string, workdays: Set<string> | null) {
  if (week) return DateTime.fromISO(week, { zone }).startOf('week');
  const today = nowIn(zone).startOf('day');
  if (!workdays?.size) return today.startOf('week');
  const restOfWeek = Array.from({ length: 8 - today.weekday }, (_, days) => today.plus({ days }));
  const hasWorkday = restOfWeek.some((date) => workdays.has(weekdayOf(date)));
  return today.startOf('week').plus({ weeks: hasWorkday ? 0 : 1 });
}

export function useCalendarWeek(staffId: string, week: string | undefined) {
  const { zone, canManage } = useWorkspace();
  const now = useNow();
  const schedules = useQuery({ ...weeklySchedulesQuery, enabled: canManage });
  const exceptions = useQuery({ ...exceptionsQuery, enabled: canManage });
  const holds = useQuery({ ...holdsQuery, enabled: canManage });
  const workdays = schedules.data
    ? new Set<string>(schedules.data.map(({ dayOfWeek }) => dayOfWeek))
    : null;
  const start = resolveWeek(week, zone, workdays);
  const settled = !canManage || schedules.data !== undefined;

  const bookings = useQuery({
    ...bookingsQuery({
      page: 1,
      pageSize: 100,
      staffId,
      from: toUtc(start),
      to: toUtc(start.plus({ weeks: 1 }).minus({ milliseconds: 1 })),
      sortOrder: 'asc',
    }),
    enabled: settled && staffId !== '',
  });

  const ready = bookings.data && settled && (!canManage || exceptions.data);
  return {
    start,
    error: bookings.error ?? schedules.error ?? exceptions.error,
    week: ready
      ? buildWeek({
          start,
          now,
          staffId,
          schedules: schedules.data ?? [],
          exceptions: exceptions.data ?? [],
          bookings: bookings.data.data,
          holds: holds.data ?? [],
        })
      : null,
  };
}
