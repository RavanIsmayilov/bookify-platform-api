import type { ReactNode } from 'react';
import type { BookingDetail } from '@/api/types';
import { useWorkspace } from '@/app/workspace';
import { money } from '@/lib/format';
import { clock, dayAndTime, inZone } from '@/lib/time';
import { StatusTag } from './status-tag';

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-3 py-2">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words font-medium">{children}</dd>
    </div>
  );
}

export function BookingFacts({ booking }: { booking: BookingDetail }) {
  const { zone } = useWorkspace();
  const { customer } = booking;
  return (
    <dl>
      <Fact label="When">
        {dayAndTime(booking.startAt, zone)} to {clock(inZone(booking.serviceEndAt, zone))}
      </Fact>
      <Fact label="Service">
        {booking.service.name}, {money(booking.price, booking.currency)}
      </Fact>
      <Fact label="With">{booking.staff.displayName}</Fact>
      <Fact label="Where">{booking.branch.name}</Fact>
      {(customer.phone || customer.email) && (
        <Fact label="Contact">
          {customer.phone && (
            <a className="mr-3 underline underline-offset-4" href={`tel:${customer.phone}`}>
              {customer.phone}
            </a>
          )}
          {customer.email && (
            <a className="underline underline-offset-4" href={`mailto:${customer.email}`}>
              {customer.email}
            </a>
          )}
        </Fact>
      )}
      {booking.customerNotes && <Fact label="Note">{booking.customerNotes}</Fact>}
      {booking.cancellationReason && <Fact label="Reason">{booking.cancellationReason}</Fact>}
      <Fact label="Status">
        <StatusTag status={booking.status} />
      </Fact>
    </dl>
  );
}
