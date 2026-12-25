import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { confirmHold } from '@/api/public';
import type { BookingReceipt, Branch, HoldReceipt, Service, Slot } from '@/api/types';
import {
  type Contact,
  type ContactErrors,
  ContactFields,
  readContact,
} from '@/features/shared/contact-fields';
import { money } from '@/lib/format';
import { dayAndTime } from '@/lib/time';
import { useNow } from '@/lib/use-now';
import { Button } from '@/ui/button';
import { ErrorNotice } from '@/ui/notice';

interface Props {
  slug: string;
  hold: HoldReceipt;
  slot: Slot;
  service: Service;
  branch: Branch;
  onBack: () => void;
  onBooked: (receipt: BookingReceipt) => void;
}

function countdown(milliseconds: number) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function ContactStep({ slug, hold, slot, service, branch, onBack, onBooked }: Props) {
  const now = useNow(1000);
  const client = useQueryClient();
  const [errors, setErrors] = useState<ContactErrors>({});
  const left = Date.parse(hold.expiresAt) - now;
  const expired = left <= 0;
  const confirm = useMutation({
    mutationFn: (contact: Contact) => confirmHold(slug, hold.token, contact),
    onSuccess: (receipt) => {
      client.invalidateQueries({ queryKey: ['bookings'] });
      onBooked(receipt);
    },
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { contact, errors: found } = readContact(event.currentTarget);
    setErrors(found);
    if (contact) confirm.mutate(contact);
  };

  return (
    <div className="mt-2 grid max-w-2xl gap-6">
      <h1 className="font-display font-semibold text-5xl leading-none tracking-[-0.03em] sm:text-6xl">
        Who is coming?
      </h1>
      <div className="rounded-2xl bg-mint px-5 py-4">
        <strong className="block font-display font-semibold text-2xl leading-tight">
          {dayAndTime(slot.startAt, branch.timezone)}
        </strong>
        <span>
          {service.name} with {slot.staffDisplayName}, {money(service.price, service.currency)}
        </span>
      </div>
      <p role="timer" className="tabular-nums">
        {expired
          ? 'We could not hold this time any longer. Pick a time again.'
          : `This time is yours for ${countdown(left)}.`}
      </p>
      <form onSubmit={submit} noValidate className="grid gap-5">
        <ContactFields errors={errors} />
        <ErrorNotice error={confirm.error} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={expired} busy={confirm.isPending}>
            Book this time
          </Button>
          <Button variant="quiet" onClick={onBack}>
            Pick another time
          </Button>
        </div>
      </form>
    </div>
  );
}
