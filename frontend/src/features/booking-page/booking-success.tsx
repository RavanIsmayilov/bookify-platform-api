import type { BookingReceipt } from '@/api/types';
import { dayAndTime } from '@/lib/time';
import { Button } from '@/ui/button';

interface Props {
  receipt: BookingReceipt;
  zone: string;
  onAgain: () => void;
}

export function BookingSuccess({ receipt, zone, onAgain }: Props) {
  return (
    <div className="mt-2 grid max-w-2xl justify-items-start gap-6">
      <h1 className="font-display font-semibold text-5xl leading-none tracking-[-0.03em] sm:text-6xl">
        See you on {dayAndTime(receipt.startAt, zone)}
      </h1>
      <p className="text-lg">
        Your booking number is <strong>{receipt.bookingNumber}</strong>. The clinic will confirm it
        soon.
      </p>
      <Button variant="quiet" onClick={onAgain}>
        Book another visit
      </Button>
    </div>
  );
}
