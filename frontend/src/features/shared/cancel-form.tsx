import type { FormEvent } from 'react';
import { cancelBooking } from '@/api/bookings';
import type { BookingDetail } from '@/api/types';
import { useWorkspace } from '@/app/workspace';
import { fullName } from '@/lib/format';
import { dayAndTime } from '@/lib/time';
import { Button } from '@/ui/button';
import { Field } from '@/ui/field';
import { ErrorNotice } from '@/ui/notice';
import { useBookingMutation } from './use-booking-mutation';

export function CancelForm({ booking, onDone }: { booking: BookingDetail; onDone: () => void }) {
  const { zone } = useWorkspace();
  const cancel = useBookingMutation((reason: string) => cancelBooking(booking.id, reason), onDone);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    cancel.mutate(String(new FormData(event.currentTarget).get('reason')).trim());
  };

  return (
    <form onSubmit={submit} className="grid gap-5">
      <p>
        {fullName(booking.customer)}, {booking.service.name}, {dayAndTime(booking.startAt, zone)}.
        The time becomes free again.
      </p>
      <Field label="Reason" name="reason" minLength={3} maxLength={500} required />
      <ErrorNotice error={cancel.error} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="danger" busy={cancel.isPending}>
          Cancel booking
        </Button>
        <Button variant="quiet" onClick={onDone}>
          Keep it
        </Button>
      </div>
    </form>
  );
}
