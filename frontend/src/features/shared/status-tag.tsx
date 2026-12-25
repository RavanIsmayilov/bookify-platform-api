import clsx from 'clsx';
import type { BookingStatus } from '@/api/types';
import { STATUS_LABELS } from './status';

const TONES: Record<BookingStatus, string> = {
  PENDING: 'hatched bg-ochre text-ink',
  CONFIRMED: 'bg-mint text-ink',
  CHECKED_IN: 'bg-pine text-white',
  IN_PROGRESS: 'bg-pine text-white',
  COMPLETED: 'bg-sand text-body',
  CANCELLED: 'bg-sand text-body line-through',
  NO_SHOW: 'bg-pink/25 text-ink',
};

export function StatusTag({ status }: { status: BookingStatus }) {
  return (
    <span
      className={clsx(
        'inline-block whitespace-nowrap rounded-full px-3 py-1 font-medium text-sm',
        TONES[status],
      )}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
