import { isValidIanaTimezone, localTimeToUtc } from './timezone.util';

describe('timezone utils', () => {
  it('uses the offset in force on the given date (DST aware)', () => {
    expect(localTimeToUtc('2026-01-15', '09:00', 'Europe/Berlin').toISO()).toBe(
      '2026-01-15T08:00:00.000Z',
    );
    expect(localTimeToUtc('2026-07-15', '09:00', 'Europe/Berlin').toISO()).toBe(
      '2026-07-15T07:00:00.000Z',
    );
  });

  it('converts Baku time, which has no DST', () => {
    expect(localTimeToUtc('2026-07-15', '09:00', 'Asia/Baku').toISO()).toBe(
      '2026-07-15T05:00:00.000Z',
    );
  });

  it('rejects unknown timezones', () => {
    expect(isValidIanaTimezone('Asia/Baku')).toBe(true);
    expect(isValidIanaTimezone('Mars/Olympus')).toBe(false);
  });
});
