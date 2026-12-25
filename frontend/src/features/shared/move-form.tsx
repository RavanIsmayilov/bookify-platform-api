import { useState } from 'react';
import { fetchSlots, moveBooking } from '@/api/bookings';
import type { BookingDetail, Slot } from '@/api/types';
import { useWorkspace } from '@/app/workspace';
import { dayAndTime } from '@/lib/time';
import { Button } from '@/ui/button';
import { ErrorNotice } from '@/ui/notice';
import { SlotPicker } from './slot-picker';
import { useBookingMutation } from './use-booking-mutation';

export function MoveForm({ booking, onDone }: { booking: BookingDetail; onDone: () => void }) {
  const { zone } = useWorkspace();
  const [slot, setSlot] = useState<Slot | null>(null);
  const move = useBookingMutation(
    ({ startAt, staffId }: Slot) => moveBooking(booking, startAt, staffId),
    onDone,
  );

  return (
    <div className="grid gap-5">
      <p>Now on {dayAndTime(booking.startAt, zone)}.</p>
      <SlotPicker
        fetcher={fetchSlots}
        branchId={booking.branchId}
        serviceId={booking.serviceId}
        staffId={booking.staffId}
        zone={zone}
        value={slot}
        onChange={setSlot}
      />
      <ErrorNotice error={move.error} />
      <div className="flex flex-wrap gap-2">
        <Button disabled={!slot} busy={move.isPending} onClick={() => slot && move.mutate(slot)}>
          Move booking
        </Button>
        <Button variant="quiet" onClick={onDone}>
          Back
        </Button>
      </div>
    </div>
  );
}
