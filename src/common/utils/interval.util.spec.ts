import { intervalsOverlap, mergeIntervals, subtractIntervals } from './interval.util';

const at = (time: string): Date => new Date(`2026-01-05T${time}:00Z`);
const span = (start: string, end: string) => ({ start: at(start), end: at(end) });

describe('interval utils', () => {
  it('treats intervals as half-open, so back-to-back slots do not overlap', () => {
    expect(intervalsOverlap(span('09:00', '10:00'), span('10:00', '11:00'))).toBe(false);
    expect(intervalsOverlap(span('09:00', '10:01'), span('10:00', '11:00'))).toBe(true);
  });

  it('splits a working day around a blocker', () => {
    expect(subtractIntervals(span('09:00', '17:00'), [span('12:00', '13:00')])).toEqual([
      span('09:00', '12:00'),
      span('13:00', '17:00'),
    ]);
  });

  it('returns nothing when the whole interval is blocked', () => {
    expect(subtractIntervals(span('09:00', '10:00'), [span('08:00', '11:00')])).toEqual([]);
  });

  it('merges overlapping and touching intervals regardless of order', () => {
    expect(
      mergeIntervals([span('13:00', '15:00'), span('09:00', '11:00'), span('11:00', '12:00')]),
    ).toEqual([span('09:00', '12:00'), span('13:00', '15:00')]);
  });
});
