import type { BookingDetail, BookingHistoryEntry } from '@/api/types';
import { useWorkspace } from '@/app/workspace';
import { inZone } from '@/lib/time';
import { STATUS_LABELS } from './status';

function describe({ fromStatus, toStatus }: BookingHistoryEntry) {
  if (fromStatus === null) return 'Booked';
  return fromStatus === toStatus ? 'Moved to a new time' : STATUS_LABELS[toStatus];
}

export function BookingHistory({ booking }: { booking: BookingDetail }) {
  const { zone } = useWorkspace();
  if (booking.history.length === 0) return null;
  return (
    <section>
      <h3 className="mb-2 font-display font-semibold text-lg">What happened so far</h3>
      <ol className="grid gap-1.5">
        {booking.history.map((entry) => (
          <li key={entry.id} className="flex justify-between gap-4">
            {describe(entry)}
            <time dateTime={entry.createdAt} className="text-muted tabular-nums">
              {inZone(entry.createdAt, zone).toFormat('d LLL, HH:mm')}
            </time>
          </li>
        ))}
      </ol>
    </section>
  );
}
