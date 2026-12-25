import clsx from 'clsx';
import type { CSSProperties } from 'react';
import type { Booking } from '@/api/types';
import { STATUS_LABELS } from '@/features/shared/status';
import { readableInk, serviceColor } from '@/lib/color';
import { fullName } from '@/lib/format';
import { clock, inZone, minutesBetween } from '@/lib/time';

interface Props {
  booking: Booking;
  color?: string | null;
  zone: string;
  style: CSSProperties;
  onOpen: () => void;
}

const COMPACT_MINUTES = 45;

export function BookingBlock({ booking, color, zone, style, onOpen }: Props) {
  const background = serviceColor(color);
  const from = clock(inZone(booking.startAt, zone));
  const until = clock(inZone(booking.serviceEndAt, zone));
  const compact = minutesBetween(booking.startAt, booking.serviceEndAt) < COMPACT_MINUTES;
  const status = booking.status;
  const isHere = status === 'CHECKED_IN' || status === 'IN_PROGRESS';

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${fullName(booking.customer)}, ${booking.service.name}, ${from} to ${until}, ${STATUS_LABELS[status]}`}
      style={{ ...style, backgroundColor: background, color: readableInk(background) }}
      className={clsx(
        'absolute inset-x-0 overflow-hidden rounded-block px-3 text-left leading-tight transition-[filter] hover:brightness-95',
        compact ? 'flex items-center gap-2' : 'flex flex-col items-start py-1.5',
        status === 'PENDING' && 'hatched',
        status === 'COMPLETED' && 'opacity-55',
        isHere && 'ring-[3px] ring-pine ring-inset',
      )}
    >
      <strong className="max-w-full truncate font-display font-semibold text-[17px]">
        {booking.customer.firstName}
      </strong>
      <span className="truncate text-sm tabular-nums">
        {compact ? from : `${from} to ${until}`}
      </span>
      {isHere && !compact && <span className="text-sm">{STATUS_LABELS[status]}</span>}
    </button>
  );
}
