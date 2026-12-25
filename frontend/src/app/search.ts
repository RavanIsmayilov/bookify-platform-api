import { z } from 'zod';

const optionalId = z.string().optional().catch(undefined);
const page = z.coerce.number().int().min(1).optional().catch(undefined);

export const BOOKING_VIEWS = [
  'upcoming',
  'PENDING',
  'CONFIRMED',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
] as const;

export const calendarSearch = z.object({
  week: z.iso.date().optional().catch(undefined),
  staff: optionalId,
  booking: optionalId,
});

export const bookingsSearch = z.object({
  view: z.enum(BOOKING_VIEWS).optional().catch(undefined),
  page,
  booking: optionalId,
});

export const customersSearch = z.object({
  customer: optionalId,
  page,
});

export const reportsSearch = z.object({
  days: z.enum(['7', '30', '90']).optional().catch(undefined),
});
