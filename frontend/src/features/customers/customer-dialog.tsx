import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { customerBookingsQuery, customerQuery } from '@/api/customers';
import type { CustomerBooking } from '@/api/types';
import { useWorkspace } from '@/app/workspace';
import { NewBookingDialog } from '@/features/shared/new-booking-dialog';
import { StatusTag } from '@/features/shared/status-tag';
import { fullName } from '@/lib/format';
import { inZone } from '@/lib/time';
import { Button } from '@/ui/button';
import { Modal } from '@/ui/modal';
import { ErrorNotice, Loading } from '@/ui/notice';

function Visits({ bookings }: { bookings: CustomerBooking[] }) {
  const { zone } = useWorkspace();
  if (bookings.length === 0) return <p className="text-muted">No bookings yet.</p>;
  return (
    <ul className="grid max-h-80 gap-1.5 overflow-y-auto">
      {bookings.map((booking) => (
        <li
          key={booking.id}
          className="flex items-center justify-between gap-4 rounded-xl bg-sand/60 py-2 pr-3 pl-4"
        >
          <span className="min-w-0">
            <span className="block truncate font-semibold">{booking.service.name}</span>
            <span className="block truncate text-muted">
              {inZone(booking.startAt, zone).toFormat('d LLLL yyyy, HH:mm')} with{' '}
              {booking.staff.displayName}
            </span>
          </span>
          <StatusTag status={booking.status} />
        </li>
      ))}
    </ul>
  );
}

export function CustomerDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const [creating, setCreating] = useState(false);
  const customer = useQuery(customerQuery(id));
  const bookings = useQuery(customerBookingsQuery(id));

  if (creating && customer.data) {
    return (
      <NewBookingDialog draft={{ customer: customer.data }} onClose={() => setCreating(false)} />
    );
  }

  return (
    <Modal title={customer.data ? fullName(customer.data) : 'Customer'} onClose={onClose}>
      <ErrorNotice error={customer.error ?? bookings.error} />
      {customer.isPending && <Loading label="Loading the customer" />}
      {customer.data && (
        <div className="grid gap-5">
          <div className="grid gap-1">
            {customer.data.phone && <p>{customer.data.phone}</p>}
            {customer.data.email && <p>{customer.data.email}</p>}
            {customer.data.notes && <p className="text-muted">{customer.data.notes}</p>}
          </div>
          <Button className="justify-self-start" onClick={() => setCreating(true)}>
            New booking
          </Button>
          <section className="grid gap-2">
            <h3 className="font-display font-semibold text-lg">Visits</h3>
            {bookings.data && <Visits bookings={bookings.data} />}
          </section>
        </div>
      )}
    </Modal>
  );
}
