import type { DateTime } from 'luxon';
import type { Interval } from '@/lib/intervals';

export const HOUR_HEIGHT = 74;
const SEAM = 4;

export function place({ start, end }: Interval, day: DateTime, firstHour: number) {
  const origin = day.set({ hour: firstHour }).toMillis();
  const scale = HOUR_HEIGHT / 3_600_000;
  return { top: (start - origin) * scale, height: Math.max((end - start) * scale - SEAM, 24) };
}
