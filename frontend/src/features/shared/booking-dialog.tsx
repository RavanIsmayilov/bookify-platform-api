import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { bookingQuery } from '@/api/bookings';
import type { BookingDetail } from '@/api/types';
import { fullName } from '@/lib/format';
import { Modal } from '@/ui/modal';
import { ErrorNotice, Loading } from '@/ui/notice';
import { BookingActions } from './booking-actions';
import { BookingFacts } from './booking-facts';
import { BookingHistory } from './booking-history';
import { CancelForm } from './cancel-form';
import { MoveForm } from './move-form';

type Step = 'overview' | 'move' | 'cancel';

const TITLES: Record<Exclude<Step, 'overview'>, string> = {
  move: 'Pick a new time',
  cancel: 'Cancel this booking?',
};

function StepContent(props: { step: Step; booking: BookingDetail; onStep: (step: Step) => void }) {
  const { step, booking, onStep } = props;
  const goBack = () => onStep('overview');
  if (step === 'move') return <MoveForm booking={booking} onDone={goBack} />;
  if (step === 'cancel') return <CancelForm booking={booking} onDone={goBack} />;
  return (
    <div className="grid gap-6">
      <BookingFacts booking={booking} />
      <BookingActions
        booking={booking}
        onMove={() => onStep('move')}
        onCancel={() => onStep('cancel')}
      />
      <BookingHistory booking={booking} />
    </div>
  );
}

export function BookingDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const [step, setStep] = useState<Step>('overview');
  const { data: booking, error } = useQuery(bookingQuery(id));
  const name = booking ? fullName(booking.customer) : 'Booking';

  return (
    <Modal title={step === 'overview' ? name : TITLES[step]} onClose={onClose}>
      <ErrorNotice error={error} />
      {!booking && !error && <Loading label="Loading the booking" />}
      {booking && <StepContent step={step} booking={booking} onStep={setStep} />}
    </Modal>
  );
}
