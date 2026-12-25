import clsx from 'clsx';
import type { BookingStatus } from '@/api/types';
import { STATUS_LABELS } from '@/features/shared/status';

interface Props {
  statuses: { status: BookingStatus; count: number }[];
  total: number;
}

const ORDER: { status: BookingStatus; fill: string }[] = [
  { status: 'COMPLETED', fill: 'bg-pine' },
  { status: 'IN_PROGRESS', fill: 'bg-pine' },
  { status: 'CHECKED_IN', fill: 'bg-pine' },
  { status: 'CONFIRMED', fill: 'bg-mint' },
  { status: 'PENDING', fill: 'hatched bg-ochre' },
  { status: 'NO_SHOW', fill: 'bg-pink' },
  { status: 'CANCELLED', fill: 'bg-[#b9b19a]' },
];

export function StatusShare({ statuses, total }: Props) {
  const parts = ORDER.flatMap(({ status, fill }) => {
    const count = statuses.find((entry) => entry.status === status)?.count ?? 0;
    return count > 0 ? [{ status, fill, count }] : [];
  });

  return (
    <>
      <div className="flex h-14 gap-0.5 overflow-hidden rounded-block" aria-hidden="true">
        {parts.map(({ status, fill, count }) => (
          <span key={status} className={fill} style={{ width: `${(count / total) * 100}%` }} />
        ))}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-7 gap-y-2">
        {parts.map(({ status, fill, count }) => (
          <li key={status} className="flex items-center gap-2.5">
            <span className={clsx('size-4 rounded-[5px]', fill)} />
            {STATUS_LABELS[status]}
            <strong className="font-semibold tabular-nums">{count}</strong>
          </li>
        ))}
      </ul>
    </>
  );
}
