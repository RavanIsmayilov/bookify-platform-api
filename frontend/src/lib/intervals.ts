export interface Interval {
  start: number;
  end: number;
}

export function subtractAll<T extends Interval>(source: T, blocked: Interval[]): T[] {
  const relevant = blocked
    .filter(({ start, end }) => start < source.end && end > source.start)
    .sort((a, b) => a.start - b.start);
  const free: T[] = [];
  let cursor = source.start;
  for (const { start, end } of relevant) {
    if (start > cursor) free.push({ ...source, start: cursor, end: start });
    cursor = Math.max(cursor, end);
  }
  if (cursor < source.end) free.push({ ...source, start: cursor });
  return free;
}

export const overlaps = (a: Interval, b: Interval) => a.start < b.end && a.end > b.start;

export const lengthInMinutes = ({ start, end }: Interval) => (end - start) / 60_000;
