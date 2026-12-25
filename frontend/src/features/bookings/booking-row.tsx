import type { Booking } from '@/api/types';
import { useWorkspace } from '@/app/workspace';
import { StatusTag } from '@/features/shared/status-tag';
import { readableInk, serviceColor } from '@/lib/color';
import { fullName, money } from '@/lib/format';
import { clock, inZone } from '@/lib/time';

interface Props {
  booking: Booking;
  color?: string | null;
  onOpen: () => void;
}

export function BookingRow({ booking, color, onOpen }: Props) {
  const { zone } = useWorkspace();
  const background = serviceColor(color);
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="grid w-full grid-cols-[72px_minmax(0,1fr)_auto] items-center gap-x-4 rounded-block bg-sand/60 pr-4 text-left transition-colors hover:bg-sand xl:grid-cols-[72px_minmax(0,1.2fr)_minmax(0,1fr)_90px_130px]"
      >
        <span
          className="grid h-full min-h-16 place-content-center rounded-l-block font-semibold tabular-nums"
          style={{ background, color: readableInk(background) }}
        >
          {clock(inZone(booking.startAt, zone))}
        </span>
        <span className="min-w-0 py-2">
          <strong className="block truncate font-display font-semibold text-lg leading-tight">
            {fullName(booking.customer)}
          </strong>
          <span className="block truncate text-body">{booking.service.name}</span>
        </span>
        <span className="truncate max-xl:hidden">{booking.staff.displayName}</span>
        <span className="text-right tabular-nums max-xl:hidden">
          {money(booking.price, booking.currency)}
        </span>
        <span className="justify-self-end">
          <StatusTag status={booking.status} />
        </span>
      </button>
    </li>
  );
}
