import { Prisma } from '@prisma/client';

/**
 * Makes transactions that claim time for the same staff member take turns until
 * they commit. Without it, concurrent inserts of overlapping slots wait for each
 * other inside the exclusion constraint and PostgreSQL aborts them as a deadlock.
 */
export async function lockStaffCalendar(
  tx: Prisma.TransactionClient,
  staffId: string,
): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${staffId}, 0))`;
}
