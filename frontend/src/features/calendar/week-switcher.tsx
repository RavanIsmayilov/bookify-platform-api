import type { DateTime } from 'luxon';
import { weekLabel } from '@/lib/time';
import { IconButton } from '@/ui/icon-button';
import { ChevronLeft, ChevronRight } from '@/ui/icons';
import type { CalendarDay } from './week-model';

interface Props {
  start: DateTime;
  days?: CalendarDay[];
  onChange: (start: DateTime) => void;
}

export function WeekSwitcher({ start, days, onChange }: Props) {
  const last = days?.at(-1)?.date ?? start.plus({ days: 4 });
  return (
    <div className="flex items-center gap-1 max-sm:w-full">
      <h2 className="mr-2 font-display font-semibold text-xl max-sm:mr-auto">
        {weekLabel(start, last)}
      </h2>
      <IconButton label="Previous week" onClick={() => onChange(start.minus({ weeks: 1 }))}>
        <ChevronLeft />
      </IconButton>
      <IconButton label="Next week" onClick={() => onChange(start.plus({ weeks: 1 }))}>
        <ChevronRight />
      </IconButton>
    </div>
  );
}
