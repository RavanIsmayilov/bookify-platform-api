/**
 * All intervals in the availability engine and booking conflict logic are
 * half-open [start, end) — a slot ending at 10:00 never conflicts with one
 * starting at 10:00. Consistently using this convention avoids off-by-one
 * slot boundary bugs.
 */
export interface HalfOpenInterval {
  start: Date;
  end: Date;
}

export function intervalsOverlap(a: HalfOpenInterval, b: HalfOpenInterval): boolean {
  return a.start < b.end && b.start < a.end;
}

export function isWithin(interval: HalfOpenInterval, point: Date): boolean {
  return point >= interval.start && point < interval.end;
}

export function subtractIntervals(
  base: HalfOpenInterval,
  blockers: HalfOpenInterval[],
): HalfOpenInterval[] {
  let remaining: HalfOpenInterval[] = [base];

  for (const blocker of blockers) {
    const next: HalfOpenInterval[] = [];
    for (const segment of remaining) {
      if (!intervalsOverlap(segment, blocker)) {
        next.push(segment);
        continue;
      }
      if (blocker.start > segment.start) {
        next.push({
          start: segment.start,
          end: new Date(Math.min(blocker.start.getTime(), segment.end.getTime())),
        });
      }
      if (blocker.end < segment.end) {
        next.push({
          start: new Date(Math.max(blocker.end.getTime(), segment.start.getTime())),
          end: segment.end,
        });
      }
    }
    remaining = next.filter((segment) => segment.start < segment.end);
  }

  return remaining;
}

export function mergeIntervals(intervals: HalfOpenInterval[]): HalfOpenInterval[] {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a.start.getTime() - b.start.getTime());
  const merged: HalfOpenInterval[] = [sorted[0]];

  for (const current of sorted.slice(1)) {
    const last = merged[merged.length - 1];
    if (current.start <= last.end) {
      last.end = new Date(Math.max(last.end.getTime(), current.end.getTime()));
    } else {
      merged.push(current);
    }
  }

  return merged;
}
