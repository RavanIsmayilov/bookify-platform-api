import { useMutation, useQueryClient } from '@tanstack/react-query';
import { DateTime } from 'luxon';
import { deleteException } from '@/api/schedules';
import type { ScheduleException, Staff } from '@/api/types';
import { useWorkspace } from '@/app/workspace';
import { closureLabel } from '@/features/calendar/week-model';
import { inZone } from '@/lib/time';
import { Button } from '@/ui/button';
import { EmptyNotice, ErrorNotice } from '@/ui/notice';

interface Props {
  staff: Staff[];
  exceptions: ScheduleException[];
}

function dateRange(exception: ScheduleException, zone: string) {
  const start = inZone(exception.startAt, zone);
  const end = inZone(exception.endAt, zone).minus({ milliseconds: 1 });
  if (start.hasSame(end, 'day')) return start.toFormat('cccc d LLLL');
  return `${start.toFormat('d LLLL')} to ${end.toFormat('d LLLL')}`;
}

export function TimeOffList({ staff, exceptions }: Props) {
  const { zone } = useWorkspace();
  const client = useQueryClient();
  const remove = useMutation({
    mutationFn: deleteException,
    onSuccess: () => client.invalidateQueries({ queryKey: ['schedules'] }),
  });
  const upcoming = exceptions
    .filter(({ endAt }) => DateTime.fromISO(endAt) > DateTime.now())
    .sort((a, b) => a.startAt.localeCompare(b.startAt));
  const nameOf = (staffId: string | null) =>
    staff.find(({ id }) => id === staffId)?.displayName ?? 'Everyone';

  return (
    <section className="grid gap-3">
      <h2 className="font-display font-semibold text-2xl">Time off</h2>
      <ErrorNotice error={remove.error} />
      {upcoming.length === 0 && <EmptyNotice>No time off is planned.</EmptyNotice>}
      <ul className="grid gap-1.5">
        {upcoming.map((exception) => (
          <li
            key={exception.id}
            className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-block bg-sand/60 py-2 pr-2 pl-4"
          >
            <strong className="font-semibold">{nameOf(exception.staffId)}</strong>
            <span>{dateRange(exception, zone)}</span>
            <span className="text-muted">{closureLabel(exception)}</span>
            <Button
              variant="quiet"
              className="ml-auto"
              disabled={remove.isPending}
              onClick={() => remove.mutate(exception.id)}
            >
              Remove
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
