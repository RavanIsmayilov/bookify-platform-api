import { useMutation, useQueryClient } from '@tanstack/react-query';
import { DateTime } from 'luxon';
import { type FormEvent, useState } from 'react';
import { createException } from '@/api/schedules';
import type { ExceptionType, Staff } from '@/api/types';
import { useWorkspace } from '@/app/workspace';
import { isoDate, nowIn, toUtc } from '@/lib/time';
import { Button } from '@/ui/button';
import { Field } from '@/ui/field';
import { Modal } from '@/ui/modal';
import { ErrorNotice } from '@/ui/notice';
import { Select } from '@/ui/select';

const KINDS: { value: ExceptionType; label: string }[] = [
  { value: 'VACATION', label: 'Vacation' },
  { value: 'DAY_OFF', label: 'Day off' },
];

export function TimeOffDialog({ staff, onClose }: { staff: Staff[]; onClose: () => void }) {
  const { zone } = useWorkspace();
  const client = useQueryClient();
  const today = isoDate(nowIn(zone));
  const [staffId, setStaffId] = useState(staff[0]?.id ?? '');
  const [type, setType] = useState<string>('VACATION');
  const [from, setFrom] = useState(today);
  const save = useMutation({
    mutationFn: createException,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['schedules'] });
      onClose();
    },
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const day = (name: string) => DateTime.fromISO(String(form.get(name)), { zone });
    save.mutate({
      staffId,
      type: type as ExceptionType,
      startAt: toUtc(day('from').startOf('day')),
      endAt: toUtc(day('until').plus({ days: 1 }).startOf('day')),
      reason: String(form.get('reason')).trim() || undefined,
    });
  };

  return (
    <Modal title="Add time off" onClose={onClose}>
      <form onSubmit={submit} className="grid gap-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Who"
            value={staffId}
            options={staff.map(({ id, displayName }) => ({ value: id, label: displayName }))}
            onChange={setStaffId}
          />
          <Select label="Kind" value={type} options={KINDS} onChange={setType} />
          <Field
            label="First day"
            name="from"
            type="date"
            min={today}
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            required
          />
          <Field
            label="Last day"
            name="until"
            type="date"
            min={from}
            defaultValue={from}
            required
          />
        </div>
        <Field label="Note (optional)" name="reason" maxLength={255} />
        <p className="text-muted">
          Bookings already made on these days stay. Move them from the calendar.
        </p>
        <ErrorNotice error={save.error} />
        <Button type="submit" busy={save.isPending} className="justify-self-start">
          Add time off
        </Button>
      </form>
    </Modal>
  );
}
