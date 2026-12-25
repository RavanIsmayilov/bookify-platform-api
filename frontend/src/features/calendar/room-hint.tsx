import { DateTime } from 'luxon';
import { useWorkspace } from '@/app/workspace';
import { clock } from '@/lib/time';
import { type CalendarWeek, largestGap } from './week-model';

export function RoomHint({ week, name }: { week: CalendarWeek; name: string }) {
  const { zone } = useWorkspace();
  const best = largestGap(week);
  if (!best) return <p>{name} is fully booked or away for the rest of this week.</p>;
  const at = (time: number) => clock(DateTime.fromMillis(time, { zone }));
  return (
    <p>
      {name} has the most room on {best.date.toFormat('cccc')}, from {at(best.gap.start)} to{' '}
      {at(best.gap.end)}.
    </p>
  );
}
