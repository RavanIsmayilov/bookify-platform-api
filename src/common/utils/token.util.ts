import { randomBytes } from 'crypto';

import { customAlphabet } from 'nanoid';

const bookingNumberAlphabet = customAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 8);

/**
 * Generates a collision-resistant, human-readable booking number such as
 * "BK-7F3K9QRT". Uniqueness within an organization is still enforced by a
 * database unique constraint; the booking service retries generation on the
 * rare collision.
 */
export function generateBookingNumber(): string {
  return `BK-${bookingNumberAlphabet()}`;
}

/**
 * Generates a URL-safe, collision-resistant public hold token that cannot be
 * enumerated or guessed, suitable for exposing to unauthenticated clients.
 */
export function generateHoldToken(): string {
  return randomBytes(32).toString('base64url');
}

export function generateOpaqueSecret(byteLength = 32): string {
  return randomBytes(byteLength).toString('hex');
}
