import { type BookingAction, runBookingAction } from '@/api/bookings';
import type { BookingDetail } from '@/api/types';
import { Button } from '@/ui/button';
import { ErrorNotice } from '@/ui/notice';
import { canCancel, canMove, nextActions } from './status';
import { useBookingMutation } from './use-booking-mutation';

interface Props {
  booking: BookingDetail;
  onMove: () => void;
  onCancel: () => void;
}

export function BookingActions({ booking, onMove, onCancel }: Props) {
  const run = useBookingMutation((action: BookingAction) => runBookingAction(booking.id, action));
  const actions = nextActions(booking.status);
  if (actions.length === 0) return null;

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        {actions.map(({ action, label }, index) => (
          <Button
            key={action}
            variant={index === 0 ? 'primary' : 'quiet'}
            disabled={run.isPending}
            onClick={() => run.mutate(action)}
          >
            {label}
          </Button>
        ))}
        {canMove(booking.status) && (
          <Button variant="quiet" onClick={onMove}>
            Move
          </Button>
        )}
        {canCancel(booking.status) && (
          <Button variant="quiet" onClick={onCancel}>
            Cancel booking
          </Button>
        )}
      </div>
      <ErrorNotice error={run.error} />
    </div>
  );
}
