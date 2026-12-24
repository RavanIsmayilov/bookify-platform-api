import { BookingStatus } from '@prisma/client';

import { assertTransitionAllowed, canTransition } from './booking-state-machine';

describe('booking state machine', () => {
  it('allows the normal lifecycle', () => {
    const path = [
      BookingStatus.PENDING,
      BookingStatus.CONFIRMED,
      BookingStatus.CHECKED_IN,
      BookingStatus.IN_PROGRESS,
      BookingStatus.COMPLETED,
    ];
    for (let i = 1; i < path.length; i += 1) {
      expect(canTransition(path[i - 1], path[i])).toBe(true);
    }
  });

  it.each([BookingStatus.COMPLETED, BookingStatus.CANCELLED, BookingStatus.NO_SHOW])(
    'treats %s as terminal',
    (status) => {
      for (const target of Object.values(BookingStatus)) {
        expect(canTransition(status, target)).toBe(false);
      }
    },
  );

  it('throws on a forbidden transition', () => {
    expect(() => assertTransitionAllowed(BookingStatus.PENDING, BookingStatus.COMPLETED)).toThrow(
      'Cannot transition a booking from PENDING to COMPLETED',
    );
  });
});
