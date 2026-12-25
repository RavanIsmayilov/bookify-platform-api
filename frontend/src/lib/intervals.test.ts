import { describe, expect, it } from 'vitest';
import { overlaps, subtractAll } from './intervals';

const day = { start: 0, end: 100 };

describe('subtractAll', () => {
  it('returns the whole interval when nothing blocks it', () => {
    expect(subtractAll(day, [])).toEqual([day]);
  });

  it('cuts out blocks that arrive unsorted and overlap each other', () => {
    const blocked = [
      { start: 60, end: 80 },
      { start: 10, end: 30 },
      { start: 20, end: 40 },
    ];
    expect(subtractAll(day, blocked)).toEqual([
      { start: 0, end: 10 },
      { start: 40, end: 60 },
      { start: 80, end: 100 },
    ]);
  });

  it('returns nothing when the interval is fully blocked', () => {
    expect(subtractAll(day, [{ start: -10, end: 110 }])).toEqual([]);
  });

  it('keeps extra fields on every piece', () => {
    const [first, second] = subtractAll({ ...day, branchId: 'main' }, [{ start: 40, end: 50 }]);
    expect(first?.branchId).toBe('main');
    expect(second?.branchId).toBe('main');
  });
});

describe('overlaps', () => {
  it('treats touching intervals as separate', () => {
    expect(overlaps({ start: 0, end: 10 }, { start: 10, end: 20 })).toBe(false);
  });
});
